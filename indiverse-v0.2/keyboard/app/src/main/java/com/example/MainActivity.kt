package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoFixHigh
import androidx.compose.material.icons.filled.Hub
import androidx.compose.material.icons.filled.Keyboard
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.example.app.CompanionViewModel
import com.example.app.ui.KnowledgeScreen
import com.example.app.ui.ProfileMacrosScreen
import com.example.app.ui.SettingsGuideScreen
import com.example.app.ui.SetupScreen
import com.example.ui.theme.AccentPreset
import com.example.ui.theme.PrismKeysTheme

private sealed class CompanionRoute(
    val route: String,
    val label: String,
    val icon: ImageVector
) {
    data object Setup : CompanionRoute("setup", "Setup & Test", Icons.Default.Keyboard)
    data object Knowledge : CompanionRoute("knowledge", "Knowledge", Icons.Default.Hub)
    data object Profile : CompanionRoute("profile", "Profile & Macros", Icons.Default.AutoFixHigh)
    data object Settings : CompanionRoute("settings", "Settings", Icons.Default.Tune)
}

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val viewModel: CompanionViewModel = viewModel()
            val settings by viewModel.settings.collectAsStateWithLifecycle()
            val banner by viewModel.statusBanner.collectAsStateWithLifecycle()
            val snackbarHostState = remember { SnackbarHostState() }

            LaunchedEffect(banner) {
                if (banner.isNotBlank()) {
                    snackbarHostState.showSnackbar(banner)
                }
            }

            PrismKeysTheme(
                accentPreset = AccentPreset.fromId(settings.accentId),
                darkTheme = settings.darkTheme
            ) {
                PrismCompanionShell(viewModel = viewModel, snackbarHostState = snackbarHostState)
            }
        }
    }
}

@Composable
private fun PrismCompanionShell(
    viewModel: CompanionViewModel,
    snackbarHostState: SnackbarHostState
) {
    val navController = rememberNavController()
    val backStack by navController.currentBackStackEntryAsState()
    val currentRoute = backStack?.destination?.route ?: CompanionRoute.Setup.route
    val routes = listOf(
        CompanionRoute.Setup,
        CompanionRoute.Knowledge,
        CompanionRoute.Profile,
        CompanionRoute.Settings
    )

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 600.dp

        Scaffold(
            snackbarHost = { SnackbarHost(snackbarHostState) },
            bottomBar = {
                if (!useRail) {
                    NavigationBar {
                        routes.forEach { item ->
                            NavigationBarItem(
                                selected = currentRoute == item.route,
                                onClick = {
                                    navController.navigate(item.route) {
                                        popUpTo(CompanionRoute.Setup.route) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = { Icon(item.icon, contentDescription = item.label) },
                                label = { Text(item.label) },
                                modifier = Modifier.testTag("nav_${item.route}")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useRail) {
                    NavigationRail {
                        routes.forEach { item ->
                            NavigationRailItem(
                                selected = currentRoute == item.route,
                                onClick = {
                                    navController.navigate(item.route) {
                                        popUpTo(CompanionRoute.Setup.route) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = { Icon(item.icon, contentDescription = item.label) },
                                label = { Text(item.label) }
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    NavHost(
                        navController = navController,
                        startDestination = CompanionRoute.Setup.route,
                        modifier = Modifier.widthIn(max = 720.dp).fillMaxSize()
                    ) {
                        composable(CompanionRoute.Setup.route) { SetupScreen(viewModel) }
                        composable(CompanionRoute.Knowledge.route) { KnowledgeScreen(viewModel) }
                        composable(CompanionRoute.Profile.route) { ProfileMacrosScreen(viewModel) }
                        composable(CompanionRoute.Settings.route) { SettingsGuideScreen(viewModel) }
                    }
                }
            }
        }
    }
}
