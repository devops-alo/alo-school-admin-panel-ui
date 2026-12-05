
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "../../components/modal/Modal";
import { hasActionAccess } from "../utils/permissions";
import styles from "./Settings.module.css";
import {
  getWebSettingsApi,
  addWebSettingsApi,
  updateWebSettingsApi,
} from "../../api/Serviceapi";

const createEventKey = (name) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const SETTINGS_TABS = [
  { label: "App Settings", value: "admin" },
  { label: "Website Settings", value: "website" },
];

const Settings = () => {
  const canView = hasActionAccess("/settings", "view");
  const canAdd = hasActionAccess("/settings", "add");
  const canEdit = hasActionAccess("/settings", "edit");
  const [activeTab, setActiveTab] = useState("admin");
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const [togglingId, setTogglingId] = useState("");
  const [modalMode, setModalMode] = useState(null);
  const [form, setForm] = useState({ name: "", value: false });
  const [errors, setErrors] = useState({});
  const fetchSettings = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getWebSettingsApi();
      const responseData = response?.data?.data;
      const records = Array.isArray(responseData)
        ? responseData
        : responseData?.data;

      if (!Array.isArray(records)) {
        throw new Error(
          "The website settings response did not contain an event list.",
        );
      }

      setEvents(
        records
          .filter((record) => record.deleted !== true)
          .map((record) => ({
            id: record._id || record.id,
            name: record.name || record.eventName,
            key:
              record.eventKey ||
              createEventKey(record.name || record.eventName || ""),
            value:
              typeof record.isActive === "boolean"
                ? record.isActive
                : record.value === true ||
                  String(record.value).toLowerCase() === "enabled",
          })),
      );
      return true;
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to load website settings.",
      );
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (canView && activeTab === "website") fetchSettings();
  }, [activeTab, canView, fetchSettings]);

  const openAddModal = () => {
    setForm({ name: "", value: false });
    setErrors({});
    setModalMode("add");
  };

  const closeModal = () => {
    setModalMode(null);
    setForm({ name: "", value: false });
    setErrors({});
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (adding) return;

    const name = form.name.trim();
    const nextErrors = {};

    if (!name) {
      nextErrors.name = "Event name is required.";
    } else if (
      events.some(
        (item) =>
          String(item.name || item.key || "").trim().toLowerCase() ===
          name.toLowerCase(),
      )
    ) {
      nextErrors.name = "A setting with this name already exists.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const payload = {
      name,
      isActive: form.value,
    };

    try {
      setAdding(true);
      await addWebSettingsApi(payload);
      closeModal();
      toast.success("Settings added successfully.");
      await fetchSettings();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Failed to add settings.");
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (setting) => {
    if (togglingId) return;
    if (!setting.id) {
      toast.error("This setting cannot be updated because it has no ID.");
      return;
    }

    const isActive = !setting.value;
    setTogglingId(setting.id);
    try {
      await updateWebSettingsApi(setting.id, { isActive });
      setEvents((currentEvents) =>
        currentEvents.map((item) =>
          item.id === setting.id ? { ...item, value: isActive } : item,
        ),
      );
      toast.success(`${setting.name} turned ${isActive ? "on" : "off"}.`);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Failed to update setting status.",
      );
    } finally {
      setTogglingId("");
    }
  };

  if (!canView) {
    return (
      <main className={styles.page}>
        <p className={styles.accessDenied} role="alert">
          You do not have permission to view Settings.
        </p>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>
            Manage settings for the admin panel and website.
          </p>
        </div>
      </div>

      <section className={styles.tableCard} aria-label="Settings">
        <div className={styles.tableHead}>
          <div className={styles.tabs} role="tablist" aria-label="Settings type">
            {SETTINGS_TABS.map((tab) => (
              <button
                key={tab.value}
                id={`${tab.value}-settings-tab`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.value}
                aria-controls={`${tab.value}-settings-panel`}
                className={`${styles.tab} ${
                  activeTab === tab.value ? styles.tabActive : ""
                }`}
                onClick={() => {
                  setActiveTab(tab.value);
                  if (tab.value === "admin") closeModal();
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {activeTab === "website" && canAdd && (
            <button
              type="button"
              className={styles.primaryButton}
              onClick={openAddModal}
            >
              Add Settings
            </button>
          )}
        </div>

        {activeTab === "admin" ? (
          <section
            id="admin-settings-panel"
            className={styles.adminPlaceholder}
            role="tabpanel"
            aria-labelledby="admin-settings-tab"
            tabIndex={0}
          >
            <h2>Admin Settings</h2>
            <p>No data Avilable</p>
          </section>
        ) : (
          <section
            id="website-settings-panel"
            role="tabpanel"
            aria-labelledby="website-settings-tab"
            tabIndex={0}
          >
            <div className={styles.tableScroll}>
              <table className={styles.eventsTable}>
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Value</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={3} className={styles.emptyState} role="status">
                        Loading settings...
                      </td>
                    </tr>
                  ) : events.length > 0 ? (
                    events.map((event) => (
                      <tr key={event.id}>
                        <td>
                          <span className={styles.eventName}>{event.name}</span>
                          <span className={styles.eventKey}>{event.key}</span>
                        </td>
                        <td>
                          <span
                            className={`${styles.statusBadge} ${
                              event.value ? styles.enabled : styles.disabled
                            }`}
                          >
                            {event.value ? "Enabled" : "Disabled"}
                          </span>
                        </td>
                        <td className={styles.actionCell}>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={event.value}
                            aria-label={`${event.name}: ${
                              event.value ? "On" : "Off"
                            }`}
                            className={`${styles.statusSwitch} ${
                              event.value ? styles.statusSwitchOn : ""
                            }`}
                            disabled={!canEdit || Boolean(togglingId)}
                            onClick={() => handleToggle(event)}
                          >
                            <span className={styles.switchThumb} />
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className={styles.emptyState}>
                        <strong>No events configured</strong>
                        <span>Add an event to manage its festival animation.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className={styles.localNotice}>
              Event settings are synced with the backend.
            </p>
          </section>
        )}
      </section>

      <Modal
        open={modalMode === "add"}
        title="Add Settings"
        onClose={closeModal}
        width={520}
      >
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <label className={styles.field}>
            <span>Settings Name</span>
            <input
              autoFocus
              type="text"
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="e.g. New Year"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "event-name-error" : undefined}
            />
            {errors.name && (
              <span className={styles.error} id="event-name-error" role="alert">
                {errors.name}
              </span>
            )}
          </label>

          <label className={styles.field}>
            <span>Status</span>
            <select
              value={form.value ? "enabled" : "disabled"}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  value: event.target.value === "enabled",
                }))
              }
            >
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </label>

          <div className={styles.modalActions}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={closeModal}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={adding}
            >
              {adding ? "Adding..." : "Add Settings"}
            </button>
          </div>
        </form>
      </Modal>

    </main>
  );
};

export default Settings;
