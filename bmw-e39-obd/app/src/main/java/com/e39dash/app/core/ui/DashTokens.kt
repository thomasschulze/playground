package com.e39dash.app.core.ui

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.unit.dp

/** Corner shapes by role (DESIGN.md: 8 dp controls, 12 dp cards, pills for toggles and badges). */
object DashShapes {
    val Control: Shape = RoundedCornerShape(8.dp)
    val Card: Shape = RoundedCornerShape(12.dp)
    val Pill: Shape = RoundedCornerShape(percent = 50)
    val Dot: Shape = CircleShape
}

/** 4 dp base unit. */
object DashSpacing {
    val Tight = 4.dp
    val Small = 8.dp
    val Medium = 16.dp
    val Large = 24.dp
    val TouchTarget = 44.dp
}
