package com.e39dash.app.diagnostics

import com.e39dash.app.diagnostics.ds2.Ds2
import com.e39dash.app.diagnostics.ds2.Ds2Response
import com.e39dash.app.diagnostics.link.SimulatedLink
import com.e39dash.app.diagnostics.ms43.Ms43Decoder
import com.e39dash.app.diagnostics.ms43.StatusBlock
import com.e39dash.app.domain.DashChannel
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class Ds2AndMs43Test {
    private val capture = SimulatedLink.MAIN_TEMPLATE

    @Test
    fun `builds the known MS43 requests with XOR checksum`() {
        assertArrayEquals(SimulatedLink.hex("12 05 0B 03 1F"), StatusBlock.MAIN.request)
        assertArrayEquals(SimulatedLink.hex("12 04 00 16"), Ds2.telegram(Ds2.DME_ADDRESS, 0x00))
    }

    @Test
    fun `accepts the real capture and rejects a corrupted copy`() {
        assertTrue(Ds2.parse(capture, Ds2.DME_ADDRESS) is Ds2Response.Ok)

        val corrupted = capture.copyOf().also { it[10] = 0x55 }
        assertEquals(Ds2Response.Corrupt, Ds2.parse(corrupted, Ds2.DME_ADDRESS))
    }

    @Test
    fun `decodes the warm idle capture`() {
        val values = Ms43Decoder.decode(StatusBlock.MAIN, capture).mapValues { it.value.value }

        assertEquals(707.0, values.getValue(DashChannel.RPM), 0.01)
        assertEquals(92.25, values.getValue(DashChannel.COOLANT_TEMP), 0.01)
        assertEquals(96.1, values.getValue(DashChannel.OIL_TEMP), 0.1)
        assertEquals(13.6, values.getValue(DashChannel.BATTERY_VOLTAGE), 0.05)
        assertEquals(988.4, values.getValue(DashChannel.AMBIENT_PRESSURE), 0.1)
        assertEquals(14.0, values.getValue(DashChannel.AIR_MASS), 0.01)
    }
}
