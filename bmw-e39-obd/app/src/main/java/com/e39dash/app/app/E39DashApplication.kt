package com.e39dash.app.app

import android.app.Application

class E39DashApplication : Application() {
    val container: AppContainer by lazy(LazyThreadSafetyMode.SYNCHRONIZED) { AppContainer(this) }
}
