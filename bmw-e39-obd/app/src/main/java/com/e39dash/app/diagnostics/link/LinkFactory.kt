package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.io.ByteStream
import com.e39dash.app.domain.AdapterKind
import com.e39dash.app.domain.ConnectionTarget
import java.io.IOException

/** Opens the byte pipe to a paired adapter; Bluetooth RFCOMM on Android. */
fun interface ByteStreamOpener {
    @Throws(IOException::class)
    fun open(address: String): ByteStream
}

fun interface LinkFactory {
    /** Creates an unopened link for [target]. May block (Bluetooth connect). */
    @Throws(IOException::class)
    fun create(target: ConnectionTarget): DiagnosticLink
}

class DefaultLinkFactory(
    private val streamOpener: ByteStreamOpener,
    private val timing: LinkTiming,
    private val elapsedMillis: () -> Long,
) : LinkFactory {
    override fun create(target: ConnectionTarget): DiagnosticLink = when (target) {
        ConnectionTarget.Demo -> SimulatedLink(elapsedMillis)

        is ConnectionTarget.Adapter -> {
            val stream = streamOpener.open(target.device.address)
            when (target.kind) {
                AdapterKind.DEEP_OBD -> DeepObdAdapterLink(stream, timing)
                AdapterKind.RAW_K_LINE -> RawKLineLink(stream, timing)
            }
        }
    }
}
