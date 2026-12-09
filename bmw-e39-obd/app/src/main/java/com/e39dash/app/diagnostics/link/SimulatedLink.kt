package com.e39dash.app.diagnostics.link

import com.e39dash.app.diagnostics.ds2.Ds2
import com.e39dash.app.diagnostics.ms43.ChannelDefinition
import com.e39dash.app.diagnostics.ms43.Ms43Channels
import com.e39dash.app.diagnostics.ms43.RawType
import com.e39dash.app.diagnostics.ms43.StatusBlock
import com.e39dash.app.domain.DashChannel
import kotlin.math.PI
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Demo mode without a car: answers like an MS43, starting from a real warm-idle
 * capture and animating a cold start and a short drive. Values are encoded with
 * the same channel table the decoder uses, so the demo exercises the real path.
 */
class SimulatedLink(private val elapsedMillis: () -> Long) : DiagnosticLink {
    private var startMillis = 0L

    override fun open() {
        startMillis = elapsedMillis()
    }

    override fun transact(telegram: ByteArray): ByteArray {
        val command = telegram.getOrNull(2)?.toInt()?.and(0xFF)
        val selector = telegram.getOrNull(3)?.toInt()?.and(0xFF)
        return when {
            command == 0x00 -> IDENT_RESPONSE.copyOf()
            command == 0x0B && selector == StatusBlock.MAIN.selector -> frame(MAIN_TEMPLATE, StatusBlock.MAIN)
            command == 0x0B && selector == StatusBlock.VANOS.selector -> frame(VANOS_TEMPLATE, StatusBlock.VANOS)
            else -> Ds2.telegram(Ds2.DME_ADDRESS, UNKNOWN_COMMAND)
        }
    }

    override fun close() = Unit

    private fun frame(template: ByteArray, block: StatusBlock): ByteArray {
        val values = simulatedValues((elapsedMillis() - startMillis) / 1_000.0)
        val frame = template.copyOf()
        Ms43Channels.inBlock(block).forEach { definition ->
            values[definition.channel]?.let { encode(frame, definition, it) }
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

    private fun encode(frame: ByteArray, definition: ChannelDefinition, physical: Double) {
        val raw = ((physical - definition.offset) / definition.factor).roundToInt()
        val index = definition.byteIndex
        when (definition.type) {
            RawType.U8 -> frame[index] = raw.coerceIn(0, 0xFF).toByte()

            RawType.S8 -> frame[index] = raw.coerceIn(Byte.MIN_VALUE.toInt(), Byte.MAX_VALUE.toInt()).toByte()

            RawType.U16_BE, RawType.S16_BE -> {
                val word = if (definition.type == RawType.U16_BE) raw.coerceIn(0, 0xFFFF) else raw
                frame[index] = (word shr 8).toByte()
                frame[index + 1] = word.toByte()
            }
        }
    }

    companion object {
        private const val IDLE_RPM = 720.0
        private const val DRIVE_CYCLE_SECONDS = 24.0
        private const val UNKNOWN_COMMAND = 0xFF

        /** Real warm-idle MS43 `0B 03` response (Logger43 docs, from bmwe46oil). */
        val MAIN_TEMPLATE: ByteArray = hex(
            "12 2D A0 02 C3 00 00 00 00 38 00 38 99 BB B5 A7 C8 01 88 FC 4E 64 35 9C 79 88 7C 2F 7C 55 " +
                "FE FE FE FE 14 47 09 76 05 05 0D 2E 90 86 C2",
        )

        private val VANOS_TEMPLATE: ByteArray = Ds2.telegram(Ds2.DME_ADDRESS, 0xA0, *IntArray(10))
        private val IDENT_RESPONSE: ByteArray = Ds2.telegram(
            Ds2.DME_ADDRESS,
            0xA0,
            *"7519308".map {
                it.code
            }.toIntArray(),
        )

        fun hex(text: String): ByteArray = text.split(" ").map { it.toInt(16).toByte() }.toByteArray()
    }
}
