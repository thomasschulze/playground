package com.e39dash.app.diagnostics

import com.e39dash.app.diagnostics.demo.SimulatedLink
import com.e39dash.app.diagnostics.link.ByteStreamOpener
import com.e39dash.app.diagnostics.link.DeepObdAdapterLink
import com.e39dash.app.diagnostics.link.DiagnosticLink
import com.e39dash.app.diagnostics.link.LinkFactory
import com.e39dash.app.diagnostics.link.LinkTiming
import com.e39dash.app.diagnostics.link.RawKLineLink
import com.e39dash.app.domain.AdapterKind
import com.e39dash.app.domain.ConnectionTarget

/** Picks the link for a target: the demo, or a transport link over a freshly opened byte stream. */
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
