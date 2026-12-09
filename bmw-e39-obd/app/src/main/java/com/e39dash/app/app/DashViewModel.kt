package com.e39dash.app.app

import androidx.lifecycle.ViewModel
import com.e39dash.app.bluetooth.BluetoothDeviceRepository
import com.e39dash.app.domain.AdapterDevice
import com.e39dash.app.domain.AdapterKind
import com.e39dash.app.domain.BluetoothAvailability
import com.e39dash.app.domain.ConnectionTarget
import com.e39dash.app.domain.SessionState
import com.e39dash.app.session.LiveDataSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Actions and state behind the screens. The session outlives it; the view model only forwards. */
class DashViewModel(private val session: LiveDataSession, private val bluetoothDevices: BluetoothDeviceRepository) :
    ViewModel() {
    val sessionState: StateFlow<SessionState> = session.state

    private val mutableAvailability = MutableStateFlow(BluetoothAvailability.PERMISSION_MISSING)
    val availability: StateFlow<BluetoothAvailability> = mutableAvailability.asStateFlow()

    private val mutableDevices = MutableStateFlow<List<AdapterDevice>>(emptyList())
    val devices: StateFlow<List<AdapterDevice>> = mutableDevices.asStateFlow()

    private val mutableAdapterKind = MutableStateFlow(AdapterKind.DEEP_OBD)
    val selectedAdapterKind: StateFlow<AdapterKind> = mutableAdapterKind.asStateFlow()

    /** Bluetooth state and pairings change outside the app; call on resume and after a permission result. */
    fun refreshDevices() {
        mutableAvailability.value = bluetoothDevices.availability()
        mutableDevices.value = bluetoothDevices.bondedDevices()
    }

    fun selectAdapterKind(kind: AdapterKind) {
        mutableAdapterKind.value = kind
    }

    fun connect(device: AdapterDevice) = session.connect(ConnectionTarget.Adapter(device, mutableAdapterKind.value))

    fun startDemo() = session.connect(ConnectionTarget.Demo)

    fun disconnect() = session.disconnect()
}
