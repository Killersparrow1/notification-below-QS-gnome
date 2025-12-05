import GObject from "gi://GObject";
import St from "gi://St";
import Clutter from "gi://Clutter";

import * as Main from "resource:///org/gnome/shell/ui/main.js";
import * as PopupMenu from "resource:///org/gnome/shell/ui/popupMenu.js";
import * as MessageList from "resource:///org/gnome/shell/ui/messageList.js";

import { Extension, gettext as _ } from "resource:///org/gnome/shell/extensions/extension.js";

/*
 * Compact notification list using the same MessageView
 * GNOME uses in the calendar popup.
 */
const QSNotificationList = GObject.registerClass(
class QSNotificationList extends MessageList.MessageView {
    constructor() {
        super();
    }

    _setupMpris() {
        // Don't embed media controls here
    }
});

/*
 * PopupBaseMenuItem wrapper – this is the only safe way
 * to insert custom content into a PopupMenu (Quick Settings)
 */
const QSNotificationItem = GObject.registerClass(
class QSNotificationItem extends PopupMenu.PopupBaseMenuItem {
    _init() {
        super._init({
            reactive: false,
            can_focus: false,
        });

        // Main vertical box inside the item
        this._box = new St.BoxLayout({
            vertical: true,
            x_expand: true,
            y_expand: true,
            style_class: "qs-inline-notification-box",
        });

        // Header label
        const header = new St.Label({
            text: _("Notifications"),
            style_class: "qs-inline-notification-header",
            x_align: Clutter.ActorAlign.START,
        });
        this._box.add_child(header);

        // Notification list
        this._list = new QSNotificationList();

        // Scroll container – the list scrolls, not the whole QS menu
        this._scroll = new St.ScrollView({
            style_class: "qs-inline-notification-scroll",
            overlay_scrollbars: true,
            x_expand: true,
            y_expand: true,
        });

        this._scroll.set_child(this._list);
        this._box.add_child(this._scroll);

        // Add our box to the PopupBaseMenuItem
        this.add_child(this._box);
    }
});

/*
 * Main extension class
 */
export default class QSInlineNotificationsExtension extends Extension {
    enable() {
        this._notifItem = new QSNotificationItem();
        this._section = new PopupMenu.PopupMenuSection();

        const qs = Main.panel.statusArea.quickSettings;
        if (!qs || !qs.menu) {
            console.error("QS Inline Notifications: quickSettings menu not found");
            return;
        }

        const qsMenu = qs.menu;
        this._qsMenu = qsMenu;

        // Remember old style so we can restore it on disable
        this._oldQsStyle = qsMenu.actor.get_style() || "";

        // Insert our section + item into the QS popup
        qsMenu.addMenuItem(this._section);
        this._section.addMenuItem(this._notifItem);

        // 🔒 Hard limit Quick Settings size (your constraint)
        // width < 800, height < 1500 – we choose a compact 600×600
        // so it looks good even on portrait screens like yours.
        qsMenu.actor.set_style(`
            max-width: 600px;
            max-height: 600px;
            width: 600px;
        `);

        // Hide notifications from the calendar popup
        const dateMenu = Main.panel.statusArea.dateMenu;
        if (dateMenu && dateMenu._messageList)
            dateMenu._messageList.visible = false;
    }

    disable() {
        // Remove our section + item
        if (this._section) {
            this._section.destroy();
            this._section = null;
        }

        // Restore original Quick Settings size/style
        if (this._qsMenu && this._qsMenu.actor) {
            this._qsMenu.actor.set_style(this._oldQsStyle || "");
        }

        // Re-show calendar notifications
        const dateMenu = Main.panel.statusArea.dateMenu;
        if (dateMenu && dateMenu._messageList)
            dateMenu._messageList.visible = true;

        this._qsMenu = null;
        this._oldQsStyle = null;
    }
}
