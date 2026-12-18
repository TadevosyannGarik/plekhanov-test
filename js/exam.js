// ============================================================
// ПРОХОЖДЕНИЕ ТЕСТА
// Требует: supabase-client.js, utils.js, toast.js, MathLive
// ============================================================
(function () {
    "use strict";

    var state = {
        code: null,
        attemptId: null,
        testTitle: "",
        timeLimitMinutes: null,
        questions: [], // из start_attempt (без правильных ответов)
        answers: {}, // { questionId: { ...student answer... } }
        currentIndex: 0,
        startedAt: null,
        timerInterval: null,
        remainingSeconds: null,
        submitting: false,
    };

    var els = {};

    // ============================================================
    // УТИЛИТЫ
    // ============================================================
    function difficultyLabel(d) {
        if (d === 1) return "Лёгкий";
        if (d === 2) return "Средний";
        if (d === 3) return "Сложный";
        return "";
    }

    function questionMaxScore(q) {
        return q.difficulty || 1;
    }

    // ============================================================
    // СТАРТ: форма ФИО + группа
    // ============================================================
    function initStart() {
        els.startScreen = document.getElementById("start-screen");
        els.examScreen = document.getElementById("exam-screen");
        els.startForm = document.getElementById("start-form");
        els.fio = document.getElementById("fio");
        els.group = document.getElementById("group");
        els.startError = document.getElementById("start-error");
        els.startBtn = document.getElementById("start-btn");
        els.startSubtitle = document.getElementById("start-subtitle");

        var params = new URLSearchParams(window.location.search);
        state.code = params.get("code");

        if (!state.code || !/^\d{6}$/.test(state.code)) {
            els.startError.textContent =
                "Неверный код теста в ссылке. Вернитесь на главную.";
            els.startBtn.disabled = true;
            return;
        }

        // Восстановить черновик ФИО/группы, если есть
        var draft = Utils.storageGet("exam_draft_" + state.code);
        if (draft && draft.fio) els.fio.value = draft.fio;
        if (draft && draft.group) els.group.value = draft.group;

        els.startForm.addEventListener("submit", function (e) {
            e.preventDefault();
            els.startError.textContent = "";

            var fio = els.fio.value.trim();
            var group = els.group.value.trim();

            if (!fio) {
                els.startError.textContent = "Введите ФИО";
                els.fio.focus();
                return;
            }
            if (!group) {
                els.startError.textContent = "Введите группу";
                els.group.focus();
                return;
            }

            // Сохранить черновик
            Utils.storageSet("exam_draft_" + state.code, {
                fio: fio,
                group: group,
            });

            els.startBtn.disabled = true;
            els.startBtn.textContent = "Загрузка...";

            startAttempt(fio, group);
        });
    }

    // ============================================================
    // ЗАПУСК ПОПЫТКИ
    // ============================================================
    function startAttempt(fio, group) {
        var client = window.supabaseClient;
        client
            .rpc("start_attempt", {
                p_code: state.code,
                p_fio: fio,
                p_group: group,
            })
            .then(function (res) {
                if (res.error) throw res.error;
                var data = res.data;
                if (data.error) {
                    throw new Error(data.error);
                }

                state.attemptId = data.attempt_id;
                state.testTitle = data.test_title || "Тест";
                state.timeLimitMinutes = data.time_limit_minutes || null;
                state.questions = data.questions || [];
                state.startedAt = new Date().toISOString();

                // Восстановить ответы из localStorage, если есть
                var draftKey = "exam_answers_" + state.attemptId;
                var savedAnswers = Utils.storageGet(draftKey);
                if (savedAnswers && typeof savedAnswers === "object") {
                    state.answers = savedAnswers;
                }

                if (state.questions.length === 0) {
                    throw new Error("В тесте нет вопросов");
                }

                // Показать экран прохождения
                els.startScreen.hidden = true;
                els.examScreen.hidden = false;

                initExamScreen();
                renderQuestion(0);
                startTimer();
            })
            .catch(function (err) {
                els.startError.textContent =
                    err.message || "Ошибка запуска теста";
                els.startBtn.disabled = false;
                els.startBtn.textContent = "Начать тест";
            });
    }

    // ============================================================
    // ИНИЦИАЛИЗАЦИЯ ЭКРАНА ПРОХОЖДЕНИЯ
    // ============================================================
    function initExamScreen() {
        els.questionContainer = document.getElementById("question-container");
        els.questionNavGrid = document.getElementById("question-nav-grid");
        els.progressLabel = document.getElementById("progress-label");
        els.progressPercent = document.getElementById("progress-percent");
        els.progressBar = document.getElementById("progress-bar");
        els.prevBtn = document.getElementById("prev-btn");
        els.nextBtn = document.getElementById("next-btn");
        els.submitBtn = document.getElementById("submit-btn");
        els.timerContainer = document.getElementById("timer-container");
        els.timerBadge = document.getElementById("timer-badge");

        els.prevBtn.addEventListener("click", function () {
            goTo(state.currentIndex - 1);
        });
        els.nextBtn.addEventListener("click", function () {
            goTo(state.currentIndex + 1);
        });
        els.submitBtn.addEventListener("click", onSubmitClick);

        // Горячие клавиши: стрелки влево/вправо, кроме полей ввода
        document.addEventListener("keydown", function (e) {
            if (
                e.target &&
                (e.target.tagName === "INPUT" ||
                    e.target.tagName === "TEXTAREA" ||
                    e.target.tagName === "MATH-FIELD")
            ) {
                return;
            }
            if (e.key === "ArrowLeft") {
                e.preventDefault();
                goTo(state.currentIndex - 1);
            } else if (e.key === "ArrowRight") {
                e.preventDefault();
                goTo(state.currentIndex + 1);
            }
        });
    }

    // ============================================================
    // ТАЙМЕР
    // ============================================================
    function startTimer() {
        if (!state.timeLimitMinutes) {
            els.timerContainer.hidden = true;
            return;
        }

        els.timerContainer.hidden = false;
        state.remainingSeconds = state.timeLimitMinutes * 60;
        updateTimerDisplay();

        state.timerInterval = setInterval(function () {
            state.remainingSeconds--;
            updateTimerDisplay();
            if (state.remainingSeconds <= 0) {
                clearInterval(state.timerInterval);
                state.timerInterval = null;
                Toast.error("Время вышло. Тест отправляется...");
                autoSubmit();
            }
        }, 1000);
    }

    function updateTimerDisplay() {
        if (state.remainingSeconds === null) return;
        var sec = Math.max(0, state.remainingSeconds);
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        var pad = function (n) {
            return n < 10 ? "0" + n : "" + n;
        };
        els.timerBadge.textContent = pad(m) + ":" + pad(s);
        if (sec <= 60) {
            els.timerBadge.classList.add("danger");
        } else {
            els.timerBadge.classList.remove("danger");
        }
    }

    // ============================================================
    // ПЕРЕХОД
    // ============================================================
    function goTo(index) {
        if (index < 0 || index >= state.questions.length) return;
        state.currentIndex = index;
        renderQuestion(index);
    }

    // ============================================================
    // ОТРИСОВКА ВОПРОСА
    // ============================================================
    function renderQuestion(index) {
        var q = state.questions[index];
        if (!q) return;

        // Прогресс
        var total = state.questions.length;
        els.progressLabel.textContent =
            "Вопрос " + (index + 1) + " из " + total;
        var answeredCount = countAnswered();
        var percent = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
        els.progressPercent.textContent = percent + "%";
        els.progressBar.style.width = percent + "%";

        // Кнопки навигации
        els.prevBtn.disabled = index === 0;
        els.nextBtn.disabled = index === total - 1;

        // Карточка вопроса
        Utils.clear(els.questionContainer);

        var card = Utils.el("div", {
            className: "question-card question-enter",
        });

        // Заголовок: номер, сложность
        var header = Utils.el(
            "div",
            {
                className: "flex justify-between items-center gap-2",
                style: "margin-bottom:1rem; flex-wrap:wrap;",
            },
            [
                Utils.el("span", {
                    className: "badge badge-outline",
                    text: "Вопрос " + (index + 1),
                }),
                Utils.el("span", { className: "badge badge-outline" }, [
                    Utils.el("span", {
                        className:
                            "difficulty-icon diff-" + (q.difficulty || 1),
                        text: String(q.difficulty || 1),
                        style: "margin-right:0.375rem;",
                    }),
                    document.createTextNode(difficultyLabel(q.difficulty)),
                ]),
            ],
        );

        card.appendChild(header);

        // Контент по типу
        var contentEl = renderQuestionContent(q);
        card.appendChild(contentEl);

        els.questionContainer.appendChild(card);

        // Анимация появления
        requestAnimationFrame(function () {
            card.classList.remove("question-enter");
        });

        // Отрисовать сетку номеров
        renderNavGrid();

        // Автофокус на первый пропуск (тип 4) или первое поле
        setTimeout(function () {
            var firstInput = card.querySelector(
                'input:not([type="radio"]):not([type="checkbox"]), math-field, textarea',
            );
            if (firstInput && typeof firstInput.focus === "function") {
                try {
                    firstInput.focus({ preventScroll: true });
                } catch (e) {}
            }
        }, 100);
    }

    function renderQuestionContent(q) {
        if (q.type === 1) return renderType1(q);
        if (q.type === 2) return renderType2(q);
        if (q.type === 3) return renderType3(q);
        if (q.type === 4) return renderType4(q);
        if (q.type === 5) return renderType5(q);
        if (q.type === 6) return renderType6(q);
        return Utils.el("p", {
            className: "text-muted",
            text: "Неизвестный тип вопроса",
        });
    }

    // ============================================================
    // ТИП 1: один верный (radio)
    // ============================================================
    function renderType1(q) {
        var content = q.content_json || {};
        var wrapper = Utils.el("div");

        if (content.text) {
            wrapper.appendChild(
                Utils.el("div", {
                    className: "question-text",
                    text: content.text,
                }),
            );
        }

        var saved = state.answers[q.id] || {};
        var selected = typeof saved.selected === "number" ? saved.selected : -1;
        var options = Array.isArray(content.options) ? content.options : [];

        options.forEach(function (opt, i) {
            var radio = Utils.el("input", {
                type: "radio",
                className: "radio",
                name: "q_" + q.id,
            });
            radio.checked = selected === i;
            radio.addEventListener("change", function () {
                state.answers[q.id] = { selected: i };
                saveDraft();
                updateOptionStyles(wrapper);
                renderNavGrid();
            });

            var card = Utils.el(
                "label",
                {
                    className:
                        "option-card" + (selected === i ? " selected" : ""),
                },
                [
                    radio,
                    Utils.el("span", { className: "option-label", text: opt }),
                ],
            );
            wrapper.appendChild(card);
        });

        return wrapper;
    }

    function updateOptionStyles(wrapper) {
        var cards = wrapper.querySelectorAll(".option-card");
        cards.forEach(function (card) {
            var input = card.querySelector("input");
            if (input && input.checked) card.classList.add("selected");
            else card.classList.remove("selected");
        });
    }

    // ============================================================
    // ТИП 2: несколько верных (checkbox)
    // ============================================================
    function renderType2(q) {
        var content = q.content_json || {};
        var wrapper = Utils.el("div");

        if (content.text) {
            wrapper.appendChild(
                Utils.el("div", {
                    className: "question-text",
                    text: content.text,
                }),
            );
        }

        var saved = state.answers[q.id] || {};
        var selected = Array.isArray(saved.selected)
            ? saved.selected.slice()
            : [];
        var options = Array.isArray(content.options) ? content.options : [];

        options.forEach(function (opt, i) {
            var checkbox = Utils.el("input", {
                type: "checkbox",
                className: "checkbox",
            });
            checkbox.checked = selected.indexOf(i) !== -1;
            checkbox.addEventListener("change", function () {
                var idx = selected.indexOf(i);
                if (checkbox.checked && idx === -1) selected.push(i);
                if (!checkbox.checked && idx !== -1) selected.splice(idx, 1);
                state.answers[q.id] = { selected: selected.slice() };
                saveDraft();
                renderNavGrid();
            });

            var card = Utils.el(
                "label",
                {
                    className:
                        "option-card" +
                        (selected.indexOf(i) !== -1 ? " selected" : ""),
                },
                [
                    checkbox,
                    Utils.el("span", { className: "option-label", text: opt }),
                ],
            );
            wrapper.appendChild(card);
        });

        return wrapper;
    }

    // ============================================================
    // ТИП 3: ввод текста
    // ============================================================
    function renderType3(q) {
        var content = q.content_json || {};
        var wrapper = Utils.el("div");

        if (content.text) {
            wrapper.appendChild(
                Utils.el("div", {
                    className: "question-text",
                    text: content.text,
                }),
            );
        }

        var saved = state.answers[q.id] || {};
        var input = Utils.el("input", {
            type: "text",
            className: "input",
            placeholder: "Введите ответ...",
            autocomplete: "off",
        });
        input.value = saved.text || "";
        input.addEventListener("input", function () {
            state.answers[q.id] = { text: input.value };
            saveDraft();
            renderNavGrid();
        });

        wrapper.appendChild(input);
        return wrapper;
    }

    // ============================================================
    // ТИП 4: пропущенные буквы
    // ============================================================
    function renderType4(q) {
        var content = q.content_json || {};
        var segments = Array.isArray(content.segments) ? content.segments : [];
        var wrapper = Utils.el("div");

        wrapper.appendChild(
            Utils.el("div", {
                className: "text-sm text-muted",
                style: "margin-bottom:0.75rem;",
                text: "Заполните пропуски буквами. Пустые пропуски считаются неверными.",
            }),
        );

        var saved = state.answers[q.id] || {};
        var blanksSaved = saved.blanks || {};

        var textLine = Utils.el("div", {
            className: "text-lg",
            style: "line-height:2.4; word-wrap:break-word;",
        });

        var inputs = [];

        segments.forEach(function (seg) {
            if (seg.type === "text") {
                textLine.appendChild(document.createTextNode(seg.value));
            } else if (seg.type === "blank") {
                var input = Utils.el("input", {
                    type: "text",
                    className: "input blank-input",
                    maxlength: "1",
                    "data-blank-id": seg.id,
                });
                input.value = blanksSaved[seg.id] || "";
                input.addEventListener("input", function () {
                    var v = input.value.slice(0, 1);
                    if (input.value !== v) input.value = v;
                    var curBlanks =
                        (state.answers[q.id] && state.answers[q.id].blanks) ||
                        {};
                    curBlanks[seg.id] = v;
                    state.answers[q.id] = { blanks: curBlanks };
                    saveDraft();
                    renderNavGrid();
                });

                input.addEventListener("keydown", function (e) {
                    var idx = inputs.indexOf(input);
                    if (
                        e.key === "Backspace" &&
                        input.value === "" &&
                        idx > 0
                    ) {
                        e.preventDefault();
                        inputs[idx - 1].focus();
                    } else if (
                        e.key === "ArrowRight" &&
                        idx < inputs.length - 1
                    ) {
                        e.preventDefault();
                        inputs[idx + 1].focus();
                    } else if (e.key === "ArrowLeft" && idx > 0) {
                        e.preventDefault();
                        inputs[idx - 1].focus();
                    }
                });

                input.addEventListener("input", function () {
                    // Автопереход к следующему пропуску после ввода
                    if (input.value.length === 1) {
                        var idx = inputs.indexOf(input);
                        if (idx < inputs.length - 1) {
                            inputs[idx + 1].focus();
                        }
                    }
                });

                inputs.push(input);
                textLine.appendChild(input);
            }
        });

        wrapper.appendChild(textLine);

        // Автофокус на первый пропуск
        if (inputs.length > 0) {
            setTimeout(function () {
                try {
                    inputs[0].focus({ preventScroll: true });
                } catch (e) {}
            }, 50);
        }

        return wrapper;
    }

    // ============================================================
    // ТИП 5: знаки препинания
    // ============================================================
    function renderType5(q) {
        var content = q.content_json || {};
        var words = Array.isArray(content.words) ? content.words : [];
        var wrapper = Utils.el("div");

        wrapper.appendChild(
            Utils.el("div", {
                className: "text-sm text-muted",
                style: "margin-bottom:0.75rem;",
                text: "Кликните по промежутку между словами и выберите знак. Не отмеченный промежуток считается пустым.",
            }),
        );

        var saved = state.answers[q.id] || {};
        var punctSaved = saved.punctuation || {};

        var line = Utils.el("div", {
            className: "text-lg",
            style: "line-height:2.4; word-wrap:break-word; position:relative;",
        });

        var gapButtons = [];

        words.forEach(function (w, i) {
            line.appendChild(Utils.el("span", { text: w }));
            if (i < words.length - 1) {
                var mark = punctSaved[i] || "";
                var gapBtn = Utils.el("button", {
                    type: "button",
                    className: "punct-gap" + (mark ? " filled" : ""),
                    text: mark || "·",
                    "data-gap": String(i),
                });

                (function (gapIndex, btn) {
                    btn.addEventListener("click", function (e) {
                        e.stopPropagation();
                        openPunctMenu(btn, gapIndex, q, line);
                    });
                })(i, gapBtn);

                gapButtons.push(gapBtn);
                line.appendChild(gapBtn);
            }
        });

        wrapper.appendChild(line);

        // Закрыть меню при клике вне
        var closeMenu = function () {
            var existing = document.querySelector(".punct-menu");
            if (existing && existing.parentNode)
                existing.parentNode.removeChild(existing);
        };
        document.addEventListener("click", closeMenu);

        return wrapper;
    }

    function openPunctMenu(anchorBtn, gapIndex, q, lineEl) {
        // Удалить старое меню
        var existing = document.querySelector(".punct-menu");
        if (existing && existing.parentNode)
            existing.parentNode.removeChild(existing);

        var marks = [",", ".", ";", ":", "—", "!", "?"];
        var menu = Utils.el("div", { className: "punct-menu" });

        var currentMark =
            (state.answers[q.id] &&
                state.answers[q.id].punctuation &&
                state.answers[q.id].punctuation[gapIndex]) ||
            "";

        // «пусто»
        var emptyBtn = Utils.el("button", {
            type: "button",
            text: "∅",
            title: "Пусто (без знака)",
            className: currentMark === "" ? "selected" : "",
        });
        emptyBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            setPunctuation(q, gapIndex, "");
            closePunctMenu();
            updatePunctDisplay(lineEl, q);
        });
        menu.appendChild(emptyBtn);

        marks.forEach(function (m) {
            var btn = Utils.el("button", {
                type: "button",
                text: m,
                className: currentMark === m ? "selected" : "",
            });
            btn.addEventListener("click", function (e) {
                e.stopPropagation();
                setPunctuation(q, gapIndex, m);
                closePunctMenu();
                updatePunctDisplay(lineEl, q);
            });
            menu.appendChild(btn);
        });

        // Позиционирование
        document.body.appendChild(menu);
        var rect = anchorBtn.getBoundingClientRect();
        var menuRect = menu.getBoundingClientRect();
        var left = rect.left + window.scrollX;
        var top = rect.bottom + window.scrollY + 4;

        // Если вылезает за правый край — сдвинуть влево
        if (left + menuRect.width > window.innerWidth - 8) {
            left = window.innerWidth - menuRect.width - 8 + window.scrollX;
        }
        if (left < 8) left = 8 + window.scrollX;

        menu.style.left = left + "px";
        menu.style.top = top + "px";
    }

    function closePunctMenu() {
        var existing = document.querySelector(".punct-menu");
        if (existing && existing.parentNode)
            existing.parentNode.removeChild(existing);
    }

    function setPunctuation(q, gapIndex, mark) {
        var cur = state.answers[q.id] || {};
        var punct = cur.punctuation || {};
        if (mark === "") {
            delete punct[gapIndex];
        } else {
            punct[gapIndex] = mark;
        }
        state.answers[q.id] = { punctuation: punct };
        saveDraft();
        renderNavGrid();
    }

    function updatePunctDisplay(lineEl, q) {
        var btns = lineEl.querySelectorAll(".punct-gap");
        var punct =
            (state.answers[q.id] && state.answers[q.id].punctuation) || {};
        btns.forEach(function (btn) {
            var gap = btn.getAttribute("data-gap");
            var mark = punct[gap] || "";
            btn.textContent = mark || "·";
            if (mark) btn.classList.add("filled");
            else btn.classList.remove("filled");
        });
    }

    // ============================================================
    // ТИП 6: математика
    // ============================================================
    function renderType6(q) {
        var content = q.content_json || {};
        var wrapper = Utils.el("div");

        if (content.text) {
            wrapper.appendChild(
                Utils.el("div", {
                    className: "question-text",
                    text: content.text,
                }),
            );
        }

        if (typeof window.MathLive === "undefined") {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-muted",
                    text: "MathLive не загружен",
                }),
            );
            return wrapper;
        }

        var saved = state.answers[q.id] || {};
        var latex = saved.latex || "";

        var mf = document.createElement("math-field");
        mf.className = "math-field-input";
        mf.style.width = "100%";
        mf.style.minHeight = "4rem";
        mf.style.fontSize = "1.25rem";
        mf.style.border = "1px solid hsl(var(--input))";
        mf.style.borderRadius = "calc(var(--radius) - 2px)";
        mf.style.padding = "0.5rem 0.75rem";
        mf.style.backgroundColor = "hsl(var(--background))";
        mf.style.color = "hsl(var(--foreground))";
        mf.mathVirtualKeyboardPolicy = "manual";

        if (latex) mf.value = latex;

        mf.addEventListener("input", function () {
            state.answers[q.id] = { latex: mf.value || "" };
            saveDraft();
            renderNavGrid();
        });

        // Кнопка клавиатуры
        var kbBtn = Utils.el("button", {
            type: "button",
            className: "btn btn-outline",
            title: "Открыть/закрыть математическую клавиатуру",
            text: "⌨",
        });
        kbBtn.addEventListener("click", function () {
            if (typeof window.mathVirtualKeyboard === "undefined") {
                Toast.error("Математическая клавиатура недоступна");
                return;
            }
            if (window.mathVirtualKeyboard.visible)
                window.mathVirtualKeyboard.hide();
            else window.mathVirtualKeyboard.show();
        });

        wrapper.appendChild(
            Utils.el("div", { className: "flex gap-2 items-start" }, [
                mf,
                kbBtn,
            ]),
        );

        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted mt-2",
                text: "Введите ответ с помощью математической клавиатуры.",
            }),
        );

        return wrapper;
    }

    // ============================================================
    // ПРОВЕРКА ОТВЕЧЕННОСТИ
    // ============================================================
    function isQuestionAnswered(q) {
        var ans = state.answers[q.id];
        if (!ans) return false;

        if (q.type === 1) {
            return typeof ans.selected === "number" && ans.selected >= 0;
        }
        if (q.type === 2) {
            return Array.isArray(ans.selected) && ans.selected.length > 0;
        }
        if (q.type === 3) {
            return !!ans.text && ans.text.trim() !== "";
        }
        if (q.type === 4) {
            var blanks = ans.blanks || {};
            return Object.keys(blanks).some(function (k) {
                return blanks[k] && blanks[k].trim() !== "";
            });
        }
        if (q.type === 5) {
            var punct = ans.punctuation || {};
            return Object.keys(punct).length > 0;
        }
        if (q.type === 6) {
            return !!ans.latex && ans.latex.trim() !== "";
        }
        return false;
    }

    function countAnswered() {
        var count = 0;
        state.questions.forEach(function (q) {
            if (isQuestionAnswered(q)) count++;
        });
        return count;
    }

    function getSkippedNumbers() {
        var skipped = [];
        state.questions.forEach(function (q, i) {
            if (!isQuestionAnswered(q)) skipped.push(i + 1);
        });
        return skipped;
    }

    // ============================================================
    // СЕТКА НОМЕРОВ
    // ============================================================
    function renderNavGrid() {
        Utils.clear(els.questionNavGrid);

        state.questions.forEach(function (q, i) {
            var cls = "qnav-btn";
            if (i === state.currentIndex) cls += " current";
            else if (isQuestionAnswered(q)) cls += " answered";
            else cls += " skipped";

            var btn = Utils.el("button", {
                type: "button",
                className: cls,
                text: String(i + 1),
                onClick: function () {
                    goTo(i);
                },
            });
            els.questionNavGrid.appendChild(btn);
        });
    }

    // ============================================================
    // ЧЕРНОВИК В LOCALSTORAGE
    // ============================================================
    function saveDraft() {
        if (!state.attemptId) return;
        Utils.storageSet("exam_answers_" + state.attemptId, state.answers);
    }

    function clearDraft() {
        if (!state.attemptId) return;
        Utils.storageRemove("exam_answers_" + state.attemptId);
    }

    // ============================================================
    // ОТПРАВКА
    // ============================================================
    function onSubmitClick() {
        var skipped = getSkippedNumbers();
        if (skipped.length > 0) {
            openConfirmDialog(
                "Завершить тест?",
                "Вы не ответили на вопросы: " +
                    skipped.join(", ") +
                    ". После отправки изменить ответы будет нельзя.",
                function () {
                    submitAttempt();
                },
            );
        } else {
            openConfirmDialog(
                "Завершить тест?",
                "Все вопросы отвечены. После отправки изменить ответы будет нельзя.",
                function () {
                    submitAttempt();
                },
            );
        }
    }

    function autoSubmit() {
        if (state.submitting) return;
        submitAttempt();
    }

    function submitAttempt() {
        if (state.submitting) return;
        state.submitting = true;

        // Отключить кнопки
        if (els.prevBtn) els.prevBtn.disabled = true;
        if (els.nextBtn) els.nextBtn.disabled = true;
        if (els.submitBtn) {
            els.submitBtn.disabled = true;
            els.submitBtn.textContent = "Отправка...";
        }
        if (state.timerInterval) {
            clearInterval(state.timerInterval);
            state.timerInterval = null;
        }

        // Подготовить ответы для RPC
        // Для типа 6: перед отправкой проверить эквивалентность
        // (запрос к Compute Engine выполняется на клиенте)
        prepareAnswersAndSubmit();
    }

    function prepareAnswersAndSubmit() {
        var client = window.supabaseClient;

        // Для каждого вопроса типа 6 с equivalence=true нужно проверить эквивалентность
        // и добавить флаг equivalent в ответ
        var promises = state.questions.map(function (q) {
            if (
                q.type === 6 &&
                q.content_json &&
                q.content_json.equivalence === true
            ) {
                var ans = state.answers[q.id] || {};
                var studentLatex = ans.latex || "";
                if (!studentLatex.trim()) return Promise.resolve();

                // Нужен правильный ответ? Он НЕ приходит клиенту!
                // Проблема: клиент не знает правильный LaTeX.
                // Решение: эквивалентность проверяется на сервере по нормализованному LaTeX,
                // а если включено equivalence — мы не можем проверить на клиенте без правильного ответа.
                //
                // ВАЖНО: в текущей архитектуре правильный ответ НЕ передаётся студенту.
                // Значит, клиент НЕ МОЖЕТ проверить эквивалентность.
                //
                // Компромисс: отправляем LaTeX как есть, сервер сравнивает нормализованный LaTeX.
                // Флаг equivalent клиент не выставляет (он не знает правильный ответ).
                //
                // ВАРИАНТ 2 (реализован): start_attempt для вопроса типа 6 с equivalence=true
                // возвращает поле "equivalence": true и "correct_latex" — но это раскрывает ответ.
                // Это плохо.
                //
                // ВАРИАНТ 3: отдельный RPC check_equivalence(attempt_id, question_id, student_latex),
                // который на сервере делает запрос к... нет, сервер не может вызвать Compute Engine.
                //
                // ИТОГ: сейчас эквивалентность НЕ работает без раскрытия ответа.
                // Для демо-теста студент должен ввести точное \frac{1}{2}.
                // Для полноценной поддержки эквивалентности нужно либо:
                //   а) передавать правильный ответ клиенту (небезопасно),
                //   б) реализовать серверную проверку LaTeX (нужен внешний сервис).
                //
                // Пока оставляем точное сравнение.
                return Promise.resolve();
            }
            return Promise.resolve();
        });

        Promise.all(promises)
            .then(function () {
                // Сформировать p_answers
                var answersPayload = {};
                state.questions.forEach(function (q) {
                    var ans = state.answers[q.id];
                    if (!ans) return;

                    if (q.type === 1) {
                        if (
                            typeof ans.selected === "number" &&
                            ans.selected >= 0
                        ) {
                            answersPayload[q.id] = { selected: ans.selected };
                        }
                    } else if (q.type === 2) {
                        if (
                            Array.isArray(ans.selected) &&
                            ans.selected.length > 0
                        ) {
                            answersPayload[q.id] = {
                                selected: ans.selected.slice(),
                            };
                        }
                    } else if (q.type === 3) {
                        if (ans.text && ans.text.trim() !== "") {
                            answersPayload[q.id] = { text: ans.text };
                        }
                    } else if (q.type === 4) {
                        if (ans.blanks) {
                            answersPayload[q.id] = { blanks: ans.blanks };
                        }
                    } else if (q.type === 5) {
                        if (ans.punctuation) {
                            answersPayload[q.id] = {
                                punctuation: ans.punctuation,
                            };
                        }
                    } else if (q.type === 6) {
                        if (ans.latex && ans.latex.trim() !== "") {
                            answersPayload[q.id] = { latex: ans.latex };
                        }
                    }
                });

                return client.rpc("submit_attempt", {
                    p_attempt_id: state.attemptId,
                    p_answers: answersPayload,
                });
            })
            .then(function (res) {
                if (res.error) throw res.error;
                var data = res.data;
                if (data.error) throw new Error(data.error);

                clearDraft();
                // Переход на страницу результата
                window.location.href =
                    "result.html?attempt=" +
                    encodeURIComponent(state.attemptId);
            })
            .catch(function (err) {
                state.submitting = false;
                if (els.submitBtn) {
                    els.submitBtn.disabled = false;
                    els.submitBtn.textContent = "Завершить";
                }
                Toast.error("Ошибка отправки: " + (err.message || err));
            });
    }

    // ============================================================
    // ДИАЛОГ ПОДТВЕРЖДЕНИЯ
    // ============================================================
    function openConfirmDialog(title, description, onConfirm) {
        var overlay = Utils.el("div", { className: "dialog-overlay" });
        var dialog = Utils.el(
            "div",
            { className: "dialog", role: "dialog", "aria-modal": "true" },
            [
                Utils.el("div", { className: "dialog-header" }, [
                    Utils.el("h3", { className: "dialog-title", text: title }),
                    Utils.el("p", {
                        className: "dialog-description",
                        text: description,
                    }),
                ]),
                Utils.el("div", { className: "dialog-footer" }, [
                    Utils.el("button", {
                        className: "btn btn-outline",
                        text: "Отмена",
                        onClick: function () {
                            document.body.removeChild(overlay);
                        },
                    }),
                    Utils.el("button", {
                        className: "btn btn-default",
                        text: "Отправить",
                        onClick: function () {
                            document.body.removeChild(overlay);
                            onConfirm();
                        },
                    }),
                ]),
            ],
        );

        overlay.appendChild(dialog);
        overlay.addEventListener("click", function (e) {
            if (e.target === overlay) document.body.removeChild(overlay);
        });
        document.body.appendChild(overlay);
    }

    // ============================================================
    // СТАРТ
    // ============================================================
    function init() {
        initStart();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
