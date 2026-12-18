// ============================================================
// TOAST-УВЕДОМЛЕНИЯ
// ============================================================
(function () {
    "use strict";

    function getContainer() {
        var c = document.getElementById("toast-container");
        if (!c) {
            c = document.createElement("div");
            c.id = "toast-container";
            c.className = "toast-container";
            c.setAttribute("aria-live", "polite");
            document.body.appendChild(c);
        }
        return c;
    }

    function show(message, type, duration) {
        type = type || "default";
        duration = duration || 3500;
        var container = getContainer();

        var toast = document.createElement("div");
        toast.className = "toast toast-" + type;
        toast.setAttribute("role", "status");

        var text = document.createElement("span");
        text.className = "toast-text";
        text.textContent = message;
        toast.appendChild(text);

        var closeBtn = document.createElement("button");
        closeBtn.className = "toast-close";
        closeBtn.setAttribute("aria-label", "Закрыть");
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", function () {
            removeToast(toast);
        });
        toast.appendChild(closeBtn);

        container.appendChild(toast);

        // Анимация появления
        requestAnimationFrame(function () {
            toast.classList.add("toast-visible");
        });

        var timer = setTimeout(function () {
            removeToast(toast);
        }, duration);

        toast._timer = timer;
    }

    function removeToast(toast) {
        if (!toast || !toast.parentNode) return;
        if (toast._timer) clearTimeout(toast._timer);
        toast.classList.remove("toast-visible");
        setTimeout(function () {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 200);
    }

    window.Toast = {
        show: show,
        success: function (msg, dur) {
            show(msg, "success", dur);
        },
        error: function (msg, dur) {
            show(msg, "error", dur || 5000);
        },
        info: function (msg, dur) {
            show(msg, "default", dur);
        },
    };
})();
