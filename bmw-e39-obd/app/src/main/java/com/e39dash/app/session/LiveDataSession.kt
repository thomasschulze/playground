package com.e39dash.app.session

import com.e39dash.app.diagnostics.link.AdapterHandshakeException
import com.e39dash.app.diagnostics.link.DiagnosticLink
import com.e39dash.app.diagnostics.link.HandshakeResult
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
import kotlinx.coroutines.Job
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.cancelAndJoin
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
 * Every connect or disconnect starts a new generation in its own job, which first
 * cancels and joins the previous one. Only the job of the current generation may
 * write [state], so a late emission of an old connection can never overwrite a
 * newer state (e.g. show "Live" after the user disconnected).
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

    @Volatile
    private var activeLink: DiagnosticLink? = null

    fun connect(target: ConnectionTarget) = startGeneration { current -> run(target, current) }

    fun disconnect() = startGeneration { current -> publish(current, SessionState.Disconnected) }

    private fun startGeneration(body: suspend (Int) -> Unit) {
        synchronized(lock) {
            val previous = job
            val current = ++generation
            job = scope.launch {
                if (previous != null) {
                    previous.cancel()
                    // Closing the socket unblocks a read that would otherwise wait for its timeout.
                    withContext(ioDispatcher) { runCatching { activeLink?.close() } }
                    previous.cancelAndJoin()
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
        val link = try {
            openLink(target)
        } catch (error: AdapterHandshakeException) {
            val reason = if (error.failure is HandshakeResult.UnsupportedVersion) {
                FailureReason.ADAPTER_FIRMWARE_TOO_OLD
            } else {
                FailureReason.ADAPTER_NOT_RECOGNISED
            }
            return publish(owner, SessionState.Failed(target, reason))
        } catch (_: IOException) {
            return publish(owner, SessionState.Failed(target, FailureReason.CONNECT_FAILED))
        }
        activeLink = link
        val needsForeground = target is ConnectionTarget.Adapter
        if (needsForeground) foreground.start()
        try {
            val poller = DmePoller(Ds2Client(link, timing, ioDispatcher, elapsedMillis), elapsedMillis)
            if (!poller.isDmeResponding()) {
                return publish(owner, SessionState.Failed(target, FailureReason.DME_NOT_RESPONDING))
            }
            publish(owner, SessionState.Live(target, LiveSnapshot.EMPTY))
            poller.snapshots().collect { publish(owner, SessionState.Live(target, it)) }
        } catch (_: DmeSilentException) {
            publish(owner, SessionState.Failed(target, FailureReason.DME_NOT_RESPONDING))
        } catch (_: IOException) {
            // A socket closed by a newer generation is not a lost link.
            currentCoroutineContext().ensureActive()
            publish(owner, SessionState.Failed(target, FailureReason.LINK_LOST))
        } finally {
            activeLink = null
            withContext(NonCancellable + ioDispatcher) { runCatching { link.close() } }
            if (needsForeground) foreground.stop()
        }
    }

    private suspend fun openLink(target: ConnectionTarget): DiagnosticLink = withContext(ioDispatcher) {
        val link = linkFactory.create(target)
        try {
            link.open()
            link
        } catch (error: IOException) {
            runCatching { link.close() }
            throw error
        }
    }
}
