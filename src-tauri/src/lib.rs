mod popup;

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, WindowEvent};

/// Argument ajouté au lancement automatique avec Windows : Nova démarre caché, près de
/// l'horloge, et reçoit quand même les contenus de tes amis.
const HIDDEN_ARG: &str = "--cache";

/// Fait réapparaître la fenêtre principale (clic sur l'icône, ou Nova relancé alors qu'il
/// tourne déjà).
fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    // Mises à jour automatiques : seulement si la configuration de construction en déclare
    // (version privée). La version publique n'en a pas et ne contacte aucun serveur.
    let updates = context.config().plugins.0.contains_key("updater");
    let builder = tauri::Builder::default()
        // Une seule copie de Nova à la fois : la relancer ré-affiche simplement la fenêtre
        // (sinon chaque contenu reçu s'afficherait deux fois).
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main(app)))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![HIDDEN_ARG]),
        ))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_process::init());
    let builder = if updates { builder.plugin(tauri_plugin_updater::Builder::new().build()) } else { builder };
    builder
        .manage(popup::PopupState::default())
        .setup(|app| {
            // Icône près de l'horloge : clic = ouvrir, menu = ouvrir / quitter
            let open = MenuItem::with_id(app, "open", "Ouvrir Nova", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quitter Nova", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &quit])?;
            let mut tray = TrayIconBuilder::with_id("nova")
                .tooltip("Nova")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                        show_main(tray.app_handle());
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            // La fenêtre est créée cachée (voir tauri.conf.json) : on l'affiche, sauf au
            // lancement automatique avec Windows.
            if !std::env::args().any(|a| a == HIDDEN_ARG) {
                show_main(app.handle());
            }
            Ok(())
        })
        // Fermer la fenêtre principale la cache seulement : Nova reste connecté en
        // arrière-plan pour recevoir les contenus. « Quitter Nova » dans le menu de l'icône
        // l'arrête vraiment.
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            popup::show_popup,
            popup::get_popup_payload,
            popup::close_popup,
            popup::popup_log,
            popup::list_monitors,
        ])
        .run(context)
        .expect("error while running tauri application");
}
