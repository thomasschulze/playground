package com.e39dash.app.session

import com.e39dash.app.diagnostics.link.AdapterNotRecognisedException
import com.e39dash.app.diagnostics.link.DiagnosticLink
import com.e39dash.app.diagnostics.link.LinkFactory
import com.e39dash.app.diagnostics.link.LinkTiming
import com.e39dash.app.diagnostics.poll.Ds2Client
import com.e39dash.app.diagnostics.poll.DmePoller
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

    private var job: Job? = null

    @Volatile
    private var activeLink: DiagnosticLink? = null

    fun connect(target: ConnectionTarget) {
        val previous = job
        job = scope.launch {
            previous?.cancelAndJoin()
            run(target)
        }
    }

    fun disconnect() {
        job?.cancel()
        job = null
        // Closing the socket unblocks a read that would otherwise wait for its timeout.
        runCatching { activeLink?.close() }
        mutableState.value = SessionState.Disconnected
    }

    private suspend fun run(target: ConnectionTarget) {
        mutableState.value = SessionState.Connecting(target)
        val link = try {
            openLink(target)
        } catch (_: AdapterNotRecognisedException) {
            return fail(target, FailureReason.ADAPTER_NOT_RECOGNISED)
        } catch (_: IOException) {
            return fail(target, FailureReason.CONNECT_FAILED)
        }
        activeLink = link
        val needsForeground = target is ConnectionTarget.Adapter
        if (needsForeground) foreground.start()
        try {
            val poller = DmePoller(Ds2Client(link, timing, ioDispatcher, elapsedMillis), elapsedMillis)
            if (!poller.isDmeResponding()) return fail(target, FailureReason.DME_NOT_RESPONDING)
            mutableState.value = SessionState.Live(target, LiveSnapshot.EMPTY)
            poller.snapshots().collect { mutableState.value = SessionState.Live(target, it) }
        } catch (_: IOException) {
            // disconnect() closes the socket under a blocked read; that is not a lost link.
            currentCoroutineContext().ensureActive()
            fail(target, FailureReason.LINK_LOST)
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

    private fun fail(target: ConnectionTarget, reason: FailureReason) {
        mutableState.value = SessionState.Failed(target, reason)
    }
}
