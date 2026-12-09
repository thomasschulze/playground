package com.e39dash.app.domain

/** How the Bluetooth adapter talks to the K-line. */
enum class AdapterKind {
    /** ELM327 hardware with the EdiabasLib replacement firmware (Deep OBD adapter). */
    DEEP_OBD,

    /** Transparent bridge: ESP32 with K-line transceiver or a K+DCAN cable. */
    RAW_K_LINE,
}

/** A paired Bluetooth device as the user sees it. */
data class AdapterDevice(val name: String, val address: String)

sealed interface ConnectionTarget {
    data object Demo : ConnectionTarget

    data class Adapter(val device: AdapterDevice, val kind: AdapterKind) : ConnectionTarget
}

enum class FailureReason {
    /** The Bluetooth connection could not be opened. */
    CONNECT_FAILED,

    /** The adapter did not answer like a Deep OBD adapter (wrong adapter type chosen?). */
    ADAPTER_NOT_RECOGNISED,

    /** A Deep OBD adapter answered, but its firmware is too old for K-line telegrams. */
    ADAPTER_FIRMWARE_TOO_OLD,

    /** The adapter answered, but the DME did not or stopped answering (ignition off, missing pin 7+8 bridge). */
    DME_NOT_RESPONDING,

    /** The connection broke while reading live data. */
    LINK_LOST,
}

sealed interface SessionState {
    data object Disconnected : SessionState

    data class Connecting(val target: ConnectionTarget) : SessionState

    data class Live(val target: ConnectionTarget, val snapshot: LiveSnapshot) : SessionState

    data class Failed(val target: ConnectionTarget, val reason: FailureReason) : SessionState
}

/** Connecting or live: a connection to the car is (being) held open. */
val SessionState.holdsConnection: Boolean
    get() = this is SessionState.Connecting || this is SessionState.Live

/** Whether paired devices can be listed and connected right now. */
enum class BluetoothAvailability {
    READY,
    PERMISSION_MISSING,
    DISABLED,
    UNSUPPORTED,
}
