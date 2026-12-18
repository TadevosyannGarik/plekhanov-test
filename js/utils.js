// ============================================================
// УТИЛИТЫ
// ============================================================
(function () {
    "use strict";

    var Utils = {};

    // Безопасное создание элемента
    Utils.el = function (tag, attrs, children) {
        var node = document.createElement(tag);
        if (attrs) {
            Object.keys(attrs).forEach(function (key) {
                var val = attrs[key];
                if (val === null || val === undefined) return;
                if (key === "className") {
                    node.className = val;
                } else if (key === "text") {
                    node.textContent = val;
                } else if (
                    key.indexOf("on") === 0 &&
                    typeof val === "function"
                ) {
                    node.addEventListener(key.slice(2).toLowerCase(), val);
                } else if (key === "dataset" && typeof val === "object") {
                    Object.keys(val).forEach(function (dk) {
                        node.dataset[dk] = val[dk];
                    });
                } else {
                    node.setAttribute(key, val);
                }
            });
        }
        if (children) {
            (Array.isArray(children) ? children : [children]).forEach(
                function (c) {
                    if (c === null || c === undefined) return;
                    if (typeof c === "string") {
                        node.appendChild(document.createTextNode(c));
                    } else {
                        node.appendChild(c);
                    }
                },
            );
        }
        return node;
    };

    // Очистить контейнер
    Utils.clear = function (node) {
        while (node.firstChild) node.removeChild(node.firstChild);
    };

    // Форматирование даты
    Utils.formatDate = function (iso) {
        if (!iso) return "—";
        var d = new Date(iso);
        if (isNaN(d.getTime())) return "—";
        var pad = function (n) {
            return n < 10 ? "0" + n : "" + n;
        };
        return (
            pad(d.getDate()) +
            "." +
            pad(d.getMonth() + 1) +
            "." +
            d.getFullYear() +
            " " +
            pad(d.getHours()) +
            ":" +
            pad(d.getMinutes())
        );
    };

    // Длительность в секундах -> "1 мин 23 с"
    Utils.formatDuration = function (sec) {
        if (sec === null || sec === undefined) return "—";
        sec = Math.max(0, Math.floor(sec));
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        if (m === 0) return s + " с";
        return m + " мин " + s + " с";
    };

    // Экранирование для использования в HTML-атрибутах (если понадобится)
    Utils.escapeAttr = function (str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    };

    // Прочитать localStorage безопасно
    Utils.storageGet = function (key) {
        try {
            var raw = window.localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    };

    Utils.storageSet = function (key, value) {
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            return false;
        }
    };

    Utils.storageRemove = function (key) {
        try {
            window.localStorage.removeItem(key);
        } catch (e) {}
    };

    // Показать/скрыть элемент
    Utils.show = function (node) {
        if (node) node.hidden = false;
    };
    Utils.hide = function (node) {
        if (node) node.hidden = true;
    };

    // Проверка prefers-reduced-motion
    Utils.prefersReducedMotion = function () {
        return (
            window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
        );
    };

    window.Utils = Utils;
})();
