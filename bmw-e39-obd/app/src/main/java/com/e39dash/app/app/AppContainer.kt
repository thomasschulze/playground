package com.e39dash.app.app

import android.content.Context
import android.os.SystemClock
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.e39dash.app.bluetooth.BluetoothDeviceRepository
import com.e39dash.app.bluetooth.RfcommStreamOpener
import com.e39dash.app.diagnostics.link.DefaultLinkFactory
import com.e39dash.app.diagnostics.link.LinkTiming
import com.e39dash.app.service.LiveDataServiceController
import com.e39dash.app.session.LiveDataSession
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/** Composition root: the only place that wires concrete implementations together. */
class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    // Outlives every screen, so polling continues with the screen off (kept alive by the foreground service).
    private val applicationScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val elapsedMillis: () -> Long = SystemClock::elapsedRealtime
    private val timing = LinkTiming()

    val bluetoothDevices = BluetoothDeviceRepository(appContext)

    val liveDataSession = LiveDataSession(
        linkFactory = DefaultLinkFactory(RfcommStreamOpener(appContext), timing, elapsedMillis),
        timing = timing,
        scope = applicationScope,
        ioDispatcher = Dispatchers.IO,
        foreground = LiveDataServiceController(appContext),
        elapsedMillis = elapsedMillis,
    )

    val viewModelFactory = viewModelFactory {
        initializer { DashViewModel(liveDataSession, bluetoothDevices) }
    }
}
