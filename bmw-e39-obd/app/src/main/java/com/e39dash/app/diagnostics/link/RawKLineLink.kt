package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.io.ByteStream
import com.e39dash.app.diagnostics.io.readExactly
import java.io.IOException

/**
 * Transparent bridge (ESP32 with K-line transceiver, K+DCAN cable): the bytes go
 * straight onto the single-wire K-line at 9600 8E1, so every sent byte comes back
 * as an echo before the DME answers.
 */
class RawKLineLink(private val stream: ByteStream, private val timing: LinkTiming) : DiagnosticLink {
    override fun open() = stream.discardInput()

    override fun transact(telegram: ByteArray): ByteArray {
        stream.discardInput()
        stream.write(telegram)
        val echo = stream.readExactly(telegram.size, timing.echoTimeoutMillis, timing.echoTimeoutMillis)
        if (!echo.contentEquals(telegram)) throw IOException("K-line echo does not match the request")
        return stream.readDs2Frame(timing)
    }

    override fun close() = stream.close()
}
