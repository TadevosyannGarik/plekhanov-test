// ============================================================
// ИНИЦИАЛИЗАЦИЯ КЛИЕНТА SUPABASE
// Требует: config.js загружен раньше, Supabase JS UMD загружен раньше
// ============================================================
(function () {
    "use strict";

    if (typeof window.supabase === "undefined") {
        console.error("[supabase-client] Библиотека Supabase JS не загружена.");
        return;
    }

    var cfg = window.APP_CONFIG || {};
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) {
        console.error(
            "[supabase-client] Не заполнены SUPABASE_URL / SUPABASE_ANON_KEY в config.js",
        );
        return;
    }

    window.supabaseClient = window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY,
        {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: false,
            },
        },
    );
})();
