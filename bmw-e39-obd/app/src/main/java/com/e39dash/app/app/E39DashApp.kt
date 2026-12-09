package com.e39dash.app.app

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.e39dash.app.domain.ConnectionTarget
import com.e39dash.app.domain.SessionState
import com.e39dash.app.feature.connect.ConnectScreen
import com.e39dash.app.feature.dashboard.DashboardScreen

/** Routes between connecting and the live dashboard; screens get plain values and callbacks. */
@Composable
fun E39DashApp(viewModel: DashViewModel, onPermissionRequest: () -> Unit, modifier: Modifier = Modifier) {
    val session by viewModel.sessionState.collectAsStateWithLifecycle()
    val availability by viewModel.availability.collectAsStateWithLifecycle()
    val devices by viewModel.devices.collectAsStateWithLifecycle()
    val selectedKind by viewModel.selectedKind.collectAsStateWithLifecycle()

    when (val state = session) {
        is SessionState.Live -> DashboardScreen(
            snapshot = state.snapshot,
            isDemo = state.target == ConnectionTarget.Demo,
            onDisconnect = viewModel::disconnect,
            modifier = modifier,
        )

        else -> ConnectScreen(
            session = state,
            availability = availability,
            devices = devices,
            selectedKind = selectedKind,
            onKindSelect = viewModel::selectKind,
            onDeviceConnect = viewModel::connect,
            onDemoStart = viewModel::startDemo,
            onPermissionRequest = onPermissionRequest,
            modifier = modifier,
        )
    }
}
