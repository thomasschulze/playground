package com.e39dash.app.diagnostics.demo

import com.e39dash.app.diagnostics.ds2.Ds2
import com.e39dash.app.diagnostics.link.DiagnosticLink
import com.e39dash.app.diagnostics.ms43.Ms43Channels
import com.e39dash.app.diagnostics.ms43.Ms43ReferenceCaptures
import com.e39dash.app.diagnostics.ms43.Ms43Requests
import com.e39dash.app.diagnostics.ms43.StatusBlock
import com.e39dash.app.domain.DashChannel
import java.io.IOException
import kotlin.math.PI
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin

/**
 * Demo mode without a car: answers like an MS43, starting from a real warm-idle
 * capture and animating a cold start and a short drive. Values are encoded with
 * the same channel table the decoder uses, so the demo exercises the real path.
 */
class SimulatedLink(private val elapsedMillis: () -> Long) : DiagnosticLink {
    private var startMillis = 0L

    @Volatile
    private var closed = false

    override fun open() {
        startMillis = elapsedMillis()
    }

    override fun transact(telegram: ByteArray): ByteArray {
        // Like a closed socket: a superseded demo connection must stop, not keep polling.
        if (closed) throw IOException("demo link closed")
        val command = telegram.getOrNull(2)?.toInt()?.and(0xFF)
        val selector = telegram.getOrNull(3)?.toInt()?.and(0xFF)
        val block = StatusBlock.entries.firstOrNull { it.selector == selector }
        return when {
            command == Ms43Requests.IDENT_COMMAND -> identResponse()
            command == Ms43Requests.READ_STATUS_BLOCK_COMMAND && block != null -> statusResponse(block)
            else -> Ds2.telegram(Ds2.DME_ADDRESS, UNKNOWN_COMMAND)
        }
    }

    override fun close() {
        closed = true
    }

    private fun statusResponse(block: StatusBlock): ByteArray {
        val values = simulatedValues((elapsedMillis() - startMillis) / 1_000.0)
        val frame = when (block) {
            StatusBlock.MAIN -> Ms43ReferenceCaptures.warmIdleMainBlock
            StatusBlock.VANOS -> Ds2.telegram(Ds2.DME_ADDRESS, Ds2.STATUS_OK, *IntArray(VANOS_DATA_BYTES))
        }
        Ms43Channels.inBlock(block).forEach { definition ->
            values[definition.channel]?.let { definition.encode(frame, it) }
        }
        frame[frame.size - 1] = Ds2.xorChecksum(frame, frame.size - 1)
        return frame
    }

    private fun simulatedValues(seconds: Double): Map<DashChannel, Double> {
        val drive = (1 + sin(seconds * 2 * PI / DRIVE_CYCLE_SECONDS)) / 2
        val rpm = IDLE_RPM + drive * 2_600 + sin(seconds * 7) * 15
        val coolant = min(92.0, 28.0 + seconds * 0.6)
        val vanosIntake = 118.5 - drive * 30
        val vanosExhaust = -105.4 + drive * 12
        return mapOf(
            DashChannel.RPM to rpm,
            DashChannel.VEHICLE_SPEED to max(0.0, (rpm - IDLE_RPM) / 26),
            DashChannel.PEDAL to drive * 38,
            DashChannel.THROTTLE to drive * 34 + 0.1,
            DashChannel.AIR_MASS to 14 + drive * 160,
            DashChannel.ENGINE_LOAD to 110 + drive * 260,
            DashChannel.COOLANT_TEMP to coolant,
            DashChannel.OIL_TEMP to min(98.0, 24.0 + seconds * 0.45),
            DashChannel.RADIATOR_OUTLET_TEMP to max(20.0, coolant - 15),
            DashChannel.INTAKE_AIR_TEMP to 31 - drive * 6,
            DashChannel.IGNITION_ANGLE to -3 + drive * 28,
            DashChannel.BATTERY_VOLTAGE to 13.9 + sin(seconds) * 0.1,
            DashChannel.VANOS_INTAKE_ACTUAL to vanosIntake,
            DashChannel.VANOS_INTAKE_TARGET to vanosIntake + 0.75,
            DashChannel.VANOS_EXHAUST_ACTUAL to vanosExhaust,
            DashChannel.VANOS_EXHAUST_TARGET to vanosExhaust - 0.75,
            DashChannel.FAN_DUTY to if (coolant > 90) 20.0 else 5.0,
        )
    }

    private fun identResponse(): ByteArray =
        Ds2.telegram(Ds2.DME_ADDRESS, Ds2.STATUS_OK, *DEMO_PART_NUMBER.map { it.code }.toIntArray())

    private companion object {
        const val IDLE_RPM = 720.0
        const val DRIVE_CYCLE_SECONDS = 24.0
        const val UNKNOWN_COMMAND = 0xFF
        const val VANOS_DATA_BYTES = 10
        const val DEMO_PART_NUMBER = "7519308"
    }
}
