package com.e39dash.app.diagnostics.ms43

import com.e39dash.app.diagnostics.ds2.hexBytes

/** Real MS43 responses, used as demo template and test fixture. */
object Ms43ReferenceCaptures {
    /**
     * `0B 03` response of an E46 330i MS43 at warm idle (Logger43 docs §5.1, captured by bmwe46oil):
     * 707 rpm, coolant 92 °C, oil 96 °C, 13.6 V. Fresh array per call.
     */
    val WARM_IDLE_MAIN_BLOCK: ByteArray
        get() = hexBytes(
            "12 2D A0 02 C3 00 00 00 00 38 00 38 99 BB B5 A7 C8 01 88 FC 4E 64 35 9C 79 88 7C 2F 7C 55 " +
                "FE FE FE FE 14 47 09 76 05 05 0D 2E 90 86 C2",
        )
}
