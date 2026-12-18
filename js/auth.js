// ============================================================
// АВТОРИЗАЦИЯ ПРЕПОДАВАТЕЛЯ
// Требует: supabase-client.js, utils.js, toast.js
// ============================================================
(function () {
    "use strict";

    var Auth = {};

    // Текущая сессия (кэш)
    var currentSession = null;

    Auth.getClient = function () {
        if (!window.supabaseClient) {
            throw new Error(
                "Supabase-клиент не инициализирован. Проверьте config.js",
            );
        }
        return window.supabaseClient;
    };

    // Вход по email и паролю
    Auth.signIn = function (email, password) {
        return Auth.getClient()
            .auth.signInWithPassword({
                email: email,
                password: password,
            })
            .then(function (res) {
                if (res.error) throw res.error;
                currentSession = res.data.session;
                return res.data.session;
            });
    };

    // Выход
    Auth.signOut = function () {
        return Auth.getClient()
            .auth.signOut()
            .then(function (res) {
                currentSession = null;
                if (res.error) throw res.error;
            });
    };

    // Получить текущую сессию (из Supabase, с кэшем)
    Auth.getSession = function () {
        if (currentSession) return Promise.resolve(currentSession);
        return Auth.getClient()
            .auth.getSession()
            .then(function (res) {
                if (res.error) throw res.error;
                currentSession = res.data.session;
                return currentSession;
            });
    };

    // Проверка: если не залогинен — редирект на teacher.html
    Auth.requireAuth = function () {
        return Auth.getSession().then(function (session) {
            if (!session) {
                window.location.href = "teacher.html";
                return null;
            }
            return session;
        });
    };

    // Редирект на teacher.html, если уже залогинен (для страницы входа)
    Auth.redirectIfAuthed = function () {
        return Auth.getSession().then(function (session) {
            if (session) {
                window.location.href = "teacher.html";
                return true;
            }
            return false;
        });
    };

    window.Auth = Auth;
})();
