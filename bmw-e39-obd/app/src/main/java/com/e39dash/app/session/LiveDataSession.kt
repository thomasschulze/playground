package com.e39dash.app.session

import com.e39dash.app.diagnostics.link.AdapterHandshakeException
import com.e39dash.app.diagnostics.link.AdapterProblem
import com.e39dash.app.diagnostics.link.DiagnosticLink
import com.e39dash.app.diagnostics.link.LinkFactory
import com.e39dash.app.diagnostics.link.LinkTiming
import com.e39dash.app.diagnostics.poll.DmePoller
import com.e39dash.app.diagnostics.poll.DmeSilentException
import com.e39dash.app.diagnostics.poll.Ds2Client
import com.e39dash.app.domain.ConnectionTarget
import com.e39dash.app.domain.FailureReason
import com.e39dash.app.domain.LiveSnapshot
import com.e39dash.app.domain.SessionState
import java.io.IOException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.DelicateCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Keeps the process alive while a car is connected; the foreground service on Android. */
interface ForegroundPort {
    fun start()

    fun stop()
}

/**
 * Owns the one connection to the car: opens the link, checks that the DME answers,
 * polls live data and reports everything as [SessionState]. Runs in an
 * application-wide scope so polling continues with the screen off.
 *
 * Every connect or disconnect starts a new generation in its own job. Starting one
 * cancels the previous job at once; the new job closes the previous link (which
 * unblocks a pending read or connect) and waits for the previous job to finish, so
 * generations never overlap. Only the current generation may write [state], so a
 * late emission of an old connection can never overwrite a newer state.
 */
class LiveDataSession(
    private val linkFactory: LinkFactory,
    private val timing: LinkTiming,
    private val scope: CoroutineScope,
    private val ioDispatcher: CoroutineDispatcher,
    private val foreground: ForegroundPort,
    private val elapsedMillis: () -> Long,
) {
    private val mutableState = MutableStateFlow<SessionState>(SessionState.Disconnected)
    val state: StateFlow<SessionState> = mutableState.asStateFlow()

    private val lock = Any()
    private var generation = 0
    private var job: Job? = null
    private var activeLink: DiagnosticLink? = null

    fun connect(target: ConnectionTarget) = startGeneration { current -> run(target, current) }

    /** Returns immediately; [state] becomes Disconnected once the previous connection is closed. */
    fun disconnect() = startGeneration { current -> publish(current, SessionState.Disconnected) }

    // ATOMIC start is a delicate API: wanted here, every generation must run its cleanup.
    @OptIn(DelicateCoroutinesApi::class)
    private fun startGeneration(body: suspend (Int) -> Unit) {
        synchronized(lock) {
            val previous = job
            previous?.cancel()
            val current = ++generation
            // ATOMIC: the body and its cleanup run even if a newer generation cancels this one first.
            job = scope.launch(start = CoroutineStart.ATOMIC) {
                if (previous != null) {
                    withContext(NonCancellable + ioDispatcher) {
                        synchronized(lock) { activeLink }?.let { runCatching { it.close() } }
                        // Joining the predecessor makes the chain transitive: it joined its own first.
                        previous.join()
                    }
                }
                body(current)
            }
        }
    }

    private fun publish(owner: Int, newState: SessionState) {
        synchronized(lock) { if (owner == generation) mutableState.value = newState }
    }

    private suspend fun run(target: ConnectionTarget, owner: Int) {
        publish(owner, SessionState.Connecting(target))
        var link: DiagnosticLink? = null
        var foregroundStarted = false
        try {
            link = try {
                openLink(target) { created -> link = created }
            } catch (error: AdapterHandshakeException) {
                return publish(owner, SessionState.Failed(target, error.problem.toFailureReason()))
            } catch (_: IOException) {
                return publish(owner, SessionState.Failed(target, FailureReason.CONNECT_FAILED))
            }
            if (target is ConnectionTarget.Adapter) {
                foreground.start()
                foregroundStarted = true
            }
            val poller = DmePoller(Ds2Client(link, timing, ioDispatcher, elapsedMillis), elapsedMillis)
            if (!poller.isDmeResponding()) {
                return publish(owner, SessionState.Failed(target, FailureReason.DME_NOT_RESPONDING))
            }
            publish(owner, SessionState.Live(target, LiveSnapshot.EMPTY))
            poller.snapshots().collect { publish(owner, SessionState.Live(target, it)) }
        } catch (_: DmeSilentException) {
            publish(owner, SessionState.Failed(target, FailureReason.DME_NOT_RESPONDING))
        } catch (_: IOException) {
            // A link closed by a newer generation is not a lost link.
            currentCoroutineContext().ensureActive()
            publish(owner, SessionState.Failed(target, FailureReason.LINK_LOST))
        } finally {
            link?.let { release(it) }
            if (foregroundStarted) foreground.stop()
        }
    }

    /**
     * Creates and opens the link. It becomes reachable for a superseding generation
     * (and reported through [onCreated]) right after creation, so a slow handshake
     * can be cut short, and it is closed on any failure, cancellation included.
     */
    private suspend fun openLink(target: ConnectionTarget, onCreated: (DiagnosticLink) -> Unit): DiagnosticLink =
        withContext(ioDispatcher) {
            val link = linkFactory.create(target)
            synchronized(lock) { activeLink = link }
            onCreated(link)
            try {
                link.open()
                link
            } catch (error: Throwable) {
                release(link)
                throw error
            }
        }

    /** Closes [link] and forgets it, unless a newer generation already owns another link. */
    private suspend fun release(link: DiagnosticLink) {
        synchronized(lock) { if (activeLink === link) activeLink = null }
        withContext(NonCancellable + ioDispatcher) { runCatching { link.close() } }
    }

    private fun AdapterProblem.toFailureReason(): FailureReason = when (this) {
        AdapterProblem.NOT_RECOGNISED -> FailureReason.ADAPTER_NOT_RECOGNISED
        AdapterProblem.FIRMWARE_TOO_OLD -> FailureReason.ADAPTER_FIRMWARE_TOO_OLD
    }
}
