package com.e39dash.app.diagnostics.poll

import com.e39dash.app.diagnostics.ds2.Ds2
import com.e39dash.app.diagnostics.ds2.Ds2Response
import com.e39dash.app.diagnostics.ds2.MalformedFrameException
import com.e39dash.app.diagnostics.io.LinkTimeoutException
import com.e39dash.app.diagnostics.link.DiagnosticLink
import com.e39dash.app.diagnostics.link.LinkTiming
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * The serial request queue: the K-line carries one request at a time, so every
 * request waits for the mutex, keeps BMW's regeneration pause and is retried up
 * to [LinkTiming.maxRetries] times. A missing or garbled answer is a result; a
 * broken link throws.
 */
class Ds2Client(
    private val link: DiagnosticLink,
    private val timing: LinkTiming,
    private val ioDispatcher: CoroutineDispatcher,
    private val elapsedMillis: () -> Long,
) {
    private val mutex = Mutex()
    private var lastExchangeAt: Long? = null

    suspend fun request(telegram: ByteArray): Ds2Response = mutex.withLock {
        val address = telegram[0].toInt() and 0xFF
        var response: Ds2Response = Ds2Response.NoAnswer
        for (attempt in 0..timing.maxRetries) {
            awaitRegeneration()
            response = try {
                Ds2.parse(withContext(ioDispatcher) { link.transact(telegram) }, address)
            } catch (_: LinkTimeoutException) {
                Ds2Response.NoAnswer
            } catch (_: MalformedFrameException) {
                Ds2Response.Corrupt
            }
            lastExchangeAt = elapsedMillis()
            if (response is Ds2Response.Ok) break
        }
        response
    }

    private suspend fun awaitRegeneration() {
        val last = lastExchangeAt ?: return
        val remaining = timing.regenerationPauseMillis - (elapsedMillis() - last)
        if (remaining > 0) delay(remaining)
    }
}
