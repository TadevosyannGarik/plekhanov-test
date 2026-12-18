// ============================================================
// КОНСТРУКТОР ТЕСТА (НОВАЯ ВЕРСИЯ)
// Требует: supabase-client.js, auth.js, utils.js, toast.js, builder-types.js
// ============================================================
(function () {
    "use strict";

    var TYPE_NAMES = {
        1: "Один верный вариант",
        2: "Несколько верных",
        3: "Ввод текста",
        4: "Пропущенные буквы",
        5: "Знаки препинания",
        6: "Математика",
    };

    var TYPE_DESCS = {
        1: "Радиокнопки, полный балл или 0",
        2: "Частичный или строгий подсчёт",
        3: "Несколько допустимых ответов",
        4: "Автопереход между пропусками",
        5: "Клик по промежутку — выбор знака",
        6: "MathLive, LaTeX, экранная клавиатура",
    };

    var state = {
        testId: null,
        test: {
            title: "",
            description: "",
            code: "",
            time_limit_minutes: null,
            threshold_excellent: 85,
            threshold_good: 70,
            threshold_satisfactory: 50,
        },
        questions: [],
        selectedIndex: -1,
        locked: false,
        dirty: false,
        view: "editor",
    };

    var els = {};

    // ============================================================
    // ГЕНЕРАЦИЯ КОДА
    // ============================================================
    function generateCode() {
        var code = "";
        for (var i = 0; i < 6; i++) code += Math.floor(Math.random() * 10);
        return code;
    }

    // ============================================================
    // ЗАГРУЗКА
    // ============================================================
    function loadTest(id) {
        var client = Auth.getClient();
        return client
            .from("tests")
            .select("*")
            .eq("id", id)
            .single()
            .then(function (res) {
                if (res.error) throw res.error;
                state.test = res.data;
                state.testId = id;
                return client
                    .from("questions")
                    .select("id, type, difficulty, order_index, content_json")
                    .eq("test_id", id)
                    .order("order_index", { ascending: true });
            })
            .then(function (res) {
                if (res.error) throw res.error;
                var questions = res.data || [];
                var ids = questions.map(function (q) {
                    return q.id;
                });
                if (ids.length === 0) {
                    state.questions = [];
                    return checkLocked();
                }
                return client
                    .from("question_answers")
                    .select("question_id, correct_json")
                    .in("question_id", ids)
                    .then(function (ansRes) {
                        if (ansRes.error) throw ansRes.error;
                        var answersMap = {};
                        (ansRes.data || []).forEach(function (a) {
                            answersMap[a.question_id] = a.correct_json;
                        });
                        state.questions = questions.map(function (q) {
                            return {
                                id: q.id,
                                type: q.type,
                                difficulty: q.difficulty,
                                order_index: q.order_index,
                                content_json: q.content_json || {},
                                correct_json: answersMap[q.id] || {},
                            };
                        });
                        return checkLocked();
                    });
            });
    }

    function checkLocked() {
        if (!state.testId) {
            state.locked = false;
            return Promise.resolve();
        }
        var client = Auth.getClient();
        return client
            .from("attempts")
            .select("id", { count: "exact", head: true })
            .eq("test_id", state.testId)
            .not("finished_at", "is", null)
            .then(function (res) {
                if (res.error) throw res.error;
                state.locked = (res.count || 0) > 0;
            });
    }

    // ============================================================
    // ОТРИСОВКА
    // ============================================================
    function render() {
        els.title.value = state.test.title || "";
        els.description.value = state.test.description || "";
        els.code.value = state.test.code || "";
        els.timeLimit.value = state.test.time_limit_minutes || "";
        els.thExcellent.value = state.test.threshold_excellent;
        els.thGood.value = state.test.threshold_good;
        els.thSatisfactory.value = state.test.threshold_satisfactory;

        var lockedEls = [
            els.title,
            els.description,
            els.code,
            els.timeLimit,
            els.thExcellent,
            els.thGood,
            els.thSatisfactory,
        ];
        lockedEls.forEach(function (el) {
            if (el) el.disabled = state.locked;
        });
        els.addQuestionBtn.disabled = state.locked;
        els.saveBtn.disabled = state.locked;
        els.regenerateBtn.disabled = state.locked;
        els.lockedBanner.hidden = !state.locked;

        renderQuestionsSidebar();
        renderEditorOrParams();
        updateSaveStatus();
    }

    function renderQuestionsSidebar() {
        Utils.clear(els.questionsList);
        els.questionsCount.textContent = String(state.questions.length);

        state.questions.forEach(function (q, index) {
            var item = Utils.el(
                "div",
                {
                    className:
                        "question-item" +
                        (index === state.selectedIndex ? " active" : ""),
                    onClick: function () {
                        selectQuestion(index);
                    },
                },
                [
                    Utils.el("span", {
                        className: "question-item-num",
                        text: String(index + 1),
                    }),
                    Utils.el("div", { className: "question-item-info" }, [
                        Utils.el("div", {
                            className: "question-item-type",
                            text: TYPE_NAMES[q.type] || "Тип " + q.type,
                        }),
                        Utils.el("div", {
                            className: "question-item-meta",
                            text:
                                "Сложность: " +
                                (q.difficulty || 1) +
                                " · " +
                                getQuestionPreviewText(q),
                        }),
                    ]),
                    Utils.el("div", { className: "question-item-actions" }, [
                        Utils.el("button", {
                            type: "button",
                            title: "Вверх",
                            text: "↑",
                            disabled:
                                state.locked || index === 0 ? "disabled" : null,
                            onClick: function (e) {
                                e.stopPropagation();
                                moveQuestion(index, -1);
                            },
                        }),
                        Utils.el("button", {
                            type: "button",
                            title: "Вниз",
                            text: "↓",
                            disabled:
                                state.locked ||
                                index === state.questions.length - 1
                                    ? "disabled"
                                    : null,
                            onClick: function (e) {
                                e.stopPropagation();
                                moveQuestion(index, 1);
                            },
                        }),
                        Utils.el("button", {
                            type: "button",
                            title: "Удалить",
                            text: "×",
                            disabled: state.locked ? "disabled" : null,
                            onClick: function (e) {
                                e.stopPropagation();
                                removeQuestion(index);
                            },
                        }),
                    ]),
                ],
            );
            els.questionsList.appendChild(item);
        });
    }

    function getQuestionPreviewText(q) {
        var c = q.content_json || {};
        if (q.type === 1 || q.type === 2 || q.type === 3 || q.type === 6) {
            return c.text ? truncate(c.text, 30) : "без текста";
        }
        if (q.type === 4) {
            var segs = c.segments || [];
            var txt = segs
                .map(function (s) {
                    return s.type === "text" ? s.value : "•";
                })
                .join("");
            return txt ? truncate(txt, 30) : "без текста";
        }
        if (q.type === 5) {
            var words = c.words || [];
            return words.length ? truncate(words.join(" "), 30) : "без текста";
        }
        return "";
    }

    function truncate(str, max) {
        if (!str) return "";
        return str.length > max ? str.slice(0, max) + "…" : str;
    }

    function renderEditorOrParams() {
        if (state.view === "params") {
            els.editorPane.hidden = true;
            els.paramsPane.hidden = false;
            els.paramsBtn.textContent = "К вопросам";
            return;
        }
        els.paramsPane.hidden = true;
        els.editorPane.hidden = false;
        els.paramsBtn.textContent = "Параметры";

        Utils.clear(els.editorPane);

        if (state.questions.length === 0) {
            els.editorPane.appendChild(renderEmptyEditor());
            return;
        }

        if (
            state.selectedIndex < 0 ||
            state.selectedIndex >= state.questions.length
        ) {
            state.selectedIndex = 0;
        }

        var q = state.questions[state.selectedIndex];
        els.editorPane.appendChild(
            renderQuestionEditor(q, state.selectedIndex),
        );
    }

    function renderEmptyEditor() {
        return Utils.el("div", { className: "editor-empty" }, [
            Utils.el("div", { className: "editor-empty-icon" }, [
                (function () {
                    var svg = document.createElementNS(
                        "http://www.w3.org/2000/svg",
                        "svg",
                    );
                    svg.setAttribute("width", "24");
                    svg.setAttribute("height", "24");
                    svg.setAttribute("viewBox", "0 0 24 24");
                    svg.setAttribute("fill", "none");
                    svg.setAttribute("stroke", "currentColor");
                    svg.setAttribute("stroke-width", "2");
                    svg.setAttribute("stroke-linecap", "round");
                    svg.setAttribute("stroke-linejoin", "round");
                    var path = document.createElementNS(
                        "http://www.w3.org/2000/svg",
                        "path",
                    );
                    path.setAttribute("d", "M12 5v14M5 12h14");
                    svg.appendChild(path);
                    return svg;
                })(),
            ]),
            Utils.el("h3", { text: "Начните с первого вопроса" }),
            Utils.el("p", {
                text: "Нажмите «Добавить вопрос» слева, чтобы выбрать тип и создать первый вопрос теста.",
            }),
        ]);
    }

    function renderQuestionEditor(q, index) {
        var wrapper = Utils.el("div");

        var header = Utils.el("div", { className: "editor-header" }, [
            Utils.el("div", { className: "editor-header-left" }, [
                Utils.el("span", {
                    className: "editor-question-badge",
                    text: "Вопрос " + (index + 1),
                }),
                Utils.el("span", {
                    className: "editor-type-badge",
                    text: TYPE_NAMES[q.type] || "Тип " + q.type,
                }),
            ]),
            renderDifficultyPicker(q),
        ]);
        wrapper.appendChild(header);

        var editorContainer = Utils.el("div");
        editorContainer.appendChild(
            BuilderTypes.renderEditor(q, function () {
                markDirty();
                renderPreviewInEditor(q);
            }),
        );
        wrapper.appendChild(editorContainer);

        var previewBox = Utils.el(
            "div",
            { className: "preview-box", id: "editor-preview-box" },
            [
                Utils.el("div", {
                    className: "preview-label",
                    text: "Предпросмотр (как увидит студент)",
                }),
                Utils.el("div", { id: "editor-preview-content" }),
            ],
        );
        wrapper.appendChild(previewBox);

        setTimeout(function () {
            renderPreviewInEditor(q);
        }, 0);

        return wrapper;
    }

    function renderDifficultyPicker(q) {
        var current = q.difficulty || 1;
        var picker = Utils.el("div", { className: "difficulty-picker" });

        [
            { val: 1, label: "Лёгкий · 1" },
            { val: 2, label: "Средний · 2" },
            { val: 3, label: "Сложный · 3" },
        ].forEach(function (d) {
            var btn = Utils.el("button", {
                type: "button",
                className: current === d.val ? "active" : "",
                text: d.label,
                disabled: state.locked ? "disabled" : null,
                onClick: function () {
                    q.difficulty = d.val;
                    markDirty();
                    renderQuestionsSidebar();
                    renderEditorOrParams();
                },
            });
            picker.appendChild(btn);
        });

        return picker;
    }

    function renderPreviewInEditor(q) {
        var box = document.getElementById("editor-preview-content");
        if (!box) return;
        Utils.clear(box);
        box.appendChild(BuilderTypes.renderPreview(q));
    }

    // ============================================================
    // ВЫБОР ВОПРОСА
    // ============================================================
    function selectQuestion(index) {
        if (index < 0 || index >= state.questions.length) return;
        state.selectedIndex = index;
        if (state.view === "params") state.view = "editor";
        render();
    }

    // ============================================================
    // ДЕЙСТВИЯ С ВОПРОСАМИ
    // ============================================================
    function addQuestion(type) {
        var q = {
            id: null,
            type: type,
            difficulty: 1,
            order_index: state.questions.length,
            content_json: {},
            correct_json: {},
        };
        if (type === 1) {
            q.content_json = { text: "", options: ["", ""] };
            q.correct_json = { correct: -1 };
        } else if (type === 2) {
            q.content_json = {
                text: "",
                options: ["", "", "", ""],
                mode: "partial",
            };
            q.correct_json = { correct: [] };
        } else if (type === 3) {
            q.content_json = { text: "" };
            q.correct_json = { accepted: [""] };
        } else if (type === 4) {
            q.content_json = {
                segments: [{ type: "text", value: "" }],
                blank_count: 0,
            };
            q.correct_json = { blanks: [] };
        } else if (type === 5) {
            q.content_json = { words: [], gap_count: 0 };
            q.correct_json = { punctuation: [] };
        } else if (type === 6) {
            q.content_json = { text: "", equivalence: false };
            q.correct_json = { latex: "" };
        }
        state.questions.push(q);
        state.selectedIndex = state.questions.length - 1;
        state.view = "editor";
        markDirty();
        render();
    }

    function removeQuestion(index) {
        state.questions.splice(index, 1);
        state.questions.forEach(function (q, i) {
            q.order_index = i;
        });
        if (state.selectedIndex >= state.questions.length)
            state.selectedIndex = state.questions.length - 1;
        if (state.questions.length === 0) state.selectedIndex = -1;
        markDirty();
        render();
    }

    function moveQuestion(index, delta) {
        var newIndex = index + delta;
        if (newIndex < 0 || newIndex >= state.questions.length) return;
        var tmp = state.questions[index];
        state.questions[index] = state.questions[newIndex];
        state.questions[newIndex] = tmp;
        state.questions.forEach(function (q, i) {
            q.order_index = i;
        });
        if (state.selectedIndex === index) state.selectedIndex = newIndex;
        else if (state.selectedIndex === newIndex) state.selectedIndex = index;
        markDirty();
        render();
    }

    // ============================================================
    // МЕНЮ ВЫБОРА ТИПА
    // ============================================================
    function openTypeMenu() {
        var overlay = Utils.el("div", { className: "type-menu-overlay" });

        var menuList = Utils.el("div", { className: "type-menu-list" });
        [1, 2, 3, 4, 5, 6].forEach(function (t) {
            var btn = Utils.el(
                "button",
                {
                    type: "button",
                    className: "type-menu-item",
                    onClick: function () {
                        document.body.removeChild(overlay);
                        addQuestion(t);
                    },
                },
                [
                    Utils.el("span", {
                        className: "type-menu-num",
                        text: String(t),
                    }),
                    Utils.el("div", { className: "type-menu-info" }, [
                        Utils.el("span", {
                            className: "type-menu-name",
                            text: TYPE_NAMES[t],
                        }),
                        Utils.el("span", {
                            className: "type-menu-desc",
                            text: TYPE_DESCS[t],
                        }),
                    ]),
                ],
            );
            menuList.appendChild(btn);
        });

        var menu = Utils.el("div", { className: "type-menu" }, [
            Utils.el("div", { className: "type-menu-head" }, [
                Utils.el("div", {
                    className: "type-menu-title",
                    text: "Выберите тип вопроса",
                }),
            ]),
            menuList,
        ]);

        overlay.appendChild(menu);
        overlay.addEventListener("click", function (e) {
            if (e.target === overlay) document.body.removeChild(overlay);
        });
        document.body.appendChild(overlay);
    }

    // ============================================================
    // СТАТУС СОХРАНЕНИЯ
    // ============================================================
    function markDirty() {
        state.dirty = true;
        updateSaveStatus();
    }

    function updateSaveStatus() {
        if (!els.saveStatus) return;
        if (state.locked) {
            els.saveStatus.textContent = "";
            els.saveStatus.className = "builder-status";
            return;
        }
        if (state.dirty) {
            els.saveStatus.textContent = "● Не сохранено";
            els.saveStatus.className = "builder-status dirty";
        } else {
            els.saveStatus.textContent = "✓ Сохранено";
            els.saveStatus.className = "builder-status saved";
        }
    }

    // ============================================================
    // СОХРАНЕНИЕ
    // ============================================================
    function save() {
        if (state.locked) {
            Toast.error("Тест заблокирован");
            return;
        }

        var title = els.title.value.trim();
        if (!title) {
            Toast.error("Введите название теста");
            els.title.focus();
            return;
        }

        var code = els.code.value.trim();
        if (!/^\d{6}$/.test(code)) {
            Toast.error("Код теста должен быть 6 цифр");
            els.code.focus();
            return;
        }

        for (var i = 0; i < state.questions.length; i++) {
            var err = validateQuestion(state.questions[i], i);
            if (err) {
                state.view = "editor";
                state.selectedIndex = i;
                render();
                Toast.error("Вопрос " + (i + 1) + ": " + err);
                return;
            }
        }

        els.saveBtn.disabled = true;
        els.saveBtn.textContent = "Сохранение...";

        var testData = {
            title: title,
            description: els.description.value.trim() || null,
            code: code,
            time_limit_minutes: els.timeLimit.value
                ? parseInt(els.timeLimit.value, 10)
                : null,
            threshold_excellent: parseFloat(els.thExcellent.value) || 85,
            threshold_good: parseFloat(els.thGood.value) || 70,
            threshold_satisfactory: parseFloat(els.thSatisfactory.value) || 50,
            updated_at: new Date().toISOString(),
        };

        var client = Auth.getClient();

        if (state.testId) {
            client
                .from("tests")
                .update(testData)
                .eq("id", state.testId)
                .then(function (res) {
                    if (res.error) throw res.error;
                    return saveQuestions();
                })
                .then(function () {
                    state.dirty = false;
                    updateSaveStatus();
                    Toast.success("Тест сохранён");
                    els.saveBtn.disabled = false;
                    els.saveBtn.textContent = "Сохранить";
                })
                .catch(function (err) {
                    Toast.error("Ошибка сохранения: " + (err.message || err));
                    els.saveBtn.disabled = false;
                    els.saveBtn.textContent = "Сохранить";
                });
        } else {
            Auth.getSession()
                .then(function (session) {
                    if (!session) throw new Error("Нет сессии");
                    testData.teacher_id = session.user.id;
                    testData.is_open = false;
                    return client
                        .from("tests")
                        .insert(testData)
                        .select("id")
                        .single();
                })
                .then(function (res) {
                    if (res.error) throw res.error;
                    state.testId = res.data.id;
                    return saveQuestions();
                })
                .then(function () {
                    state.dirty = false;
                    updateSaveStatus();
                    Toast.success("Тест создан");
                    setTimeout(function () {
                        window.location.href = "dashboard.html";
                    }, 600);
                })
                .catch(function (err) {
                    Toast.error("Ошибка сохранения: " + (err.message || err));
                    els.saveBtn.disabled = false;
                    els.saveBtn.textContent = "Сохранить";
                });
        }
    }

    function saveQuestions() {
        var client = Auth.getClient();
        var testId = state.testId;

        return client
            .from("questions")
            .delete()
            .eq("test_id", testId)
            .then(function (res) {
                if (res.error) throw res.error;
                if (state.questions.length === 0) return;

                var questionsPayload = state.questions.map(function (q, i) {
                    return {
                        test_id: testId,
                        type: q.type,
                        difficulty: q.difficulty || 1,
                        order_index: i,
                        content_json: q.content_json,
                    };
                });

                return client
                    .from("questions")
                    .insert(questionsPayload)
                    .select("id, order_index");
            })
            .then(function (res) {
                if (!res || !res.data) return;
                if (res.error) throw res.error;
                var inserted = res.data || [];
                var answersPayload = [];
                inserted.forEach(function (ins) {
                    var q = state.questions[ins.order_index];
                    if (!q) return;
                    q.id = ins.id;
                    answersPayload.push({
                        question_id: ins.id,
                        correct_json: q.correct_json,
                    });
                });
                if (answersPayload.length === 0) return;
                return client
                    .from("question_answers")
                    .insert(answersPayload)
                    .then(function (ansRes) {
                        if (ansRes.error) throw ansRes.error;
                    });
            });
    }

    function validateQuestion(q, index) {
        if (q.type === 1) {
            var c = q.content_json || {},
                cor = q.correct_json || {};
            if (!c.text || !c.text.trim()) return "введите текст вопроса";
            var opts = c.options || [];
            if (opts.length < 2) return "нужно минимум 2 варианта";
            if (
                opts.some(function (o) {
                    return !o || !o.trim();
                })
            )
                return "заполните все варианты";
            if (
                typeof cor.correct !== "number" ||
                cor.correct < 0 ||
                cor.correct >= opts.length
            )
                return "отметьте правильный вариант";
            return null;
        }
        if (q.type === 2) {
            var c2 = q.content_json || {},
                cor2 = q.correct_json || {};
            if (!c2.text || !c2.text.trim()) return "введите текст вопроса";
            var opts2 = c2.options || [];
            if (opts2.length < 2) return "нужно минимум 2 варианта";
            if (
                opts2.some(function (o) {
                    return !o || !o.trim();
                })
            )
                return "заполните все варианты";
            if (!cor2.correct || cor2.correct.length === 0)
                return "отметьте хотя бы один верный вариант";
            return null;
        }
        if (q.type === 3) {
            var c3 = q.content_json || {},
                cor3 = q.correct_json || {};
            if (!c3.text || !c3.text.trim()) return "введите текст вопроса";
            if (
                !cor3.accepted ||
                cor3.accepted.length === 0 ||
                cor3.accepted.some(function (a) {
                    return !a || !a.trim();
                })
            )
                return "заполните допустимые ответы";
            return null;
        }
        if (q.type === 4) {
            var c4 = q.content_json || {},
                cor4 = q.correct_json || {};
            var segs = c4.segments || [];
            var blankSegs = segs.filter(function (s) {
                return s.type === "blank";
            });
            if (blankSegs.length === 0) return "добавьте хотя бы один пропуск";
            var blanksArr = cor4.blanks || [];
            for (var bi = 0; bi < blankSegs.length; bi++) {
                var found = blanksArr.find(function (b) {
                    return b.id === blankSegs[bi].id;
                });
                if (!found || !found.answer || !found.answer.trim())
                    return "заполните букву для пропуска " + (bi + 1);
            }
            if (
                !segs.some(function (s) {
                    return s.type === "text" && s.value && s.value.trim();
                })
            )
                return "введите текст с пропусками";
            return null;
        }
        if (q.type === 5) {
            var c5 = q.content_json || {},
                cor5 = q.correct_json || {};
            var words = c5.words || [];
            if (words.length < 2) return "введите минимум два слова";
            var punct = cor5.punctuation || [];
            if (
                !punct.some(function (p) {
                    return p.mark !== null && p.mark !== "";
                })
            )
                return "добавьте хотя бы один знак препинания";
            return null;
        }
        if (q.type === 6) {
            var c6 = q.content_json || {},
                cor6 = q.correct_json || {};
            if (!c6.text || !c6.text.trim()) return "введите текст вопроса";
            if (!cor6.latex || !cor6.latex.trim())
                return "введите правильный ответ (LaTeX)";
            return null;
        }
        return null;
    }

    // ============================================================
    // ИНИЦИАЛИЗАЦИЯ
    // ============================================================
    function init() {
        els.title = document.getElementById("test-title");
        els.description = document.getElementById("test-description");
        els.code = document.getElementById("test-code");
        els.timeLimit = document.getElementById("test-time-limit");
        els.thExcellent = document.getElementById("th-excellent");
        els.thGood = document.getElementById("th-good");
        els.thSatisfactory = document.getElementById("th-satisfactory");
        els.questionsList = document.getElementById("questions-list");
        els.questionsCount = document.getElementById("questions-count");
        els.addQuestionBtn = document.getElementById("add-question-btn");
        els.saveBtn = document.getElementById("save-btn");
        els.paramsBtn = document.getElementById("params-btn");
        els.regenerateBtn = document.getElementById("regenerate-code-btn");
        els.lockedBanner = document.getElementById("locked-banner");
        els.editorPane = document.getElementById("editor-pane");
        els.paramsPane = document.getElementById("params-pane");
        els.saveStatus = document.getElementById("save-status");

        els.addQuestionBtn.addEventListener("click", function () {
            if (state.locked) return;
            openTypeMenu();
        });

        els.saveBtn.addEventListener("click", save);

        els.paramsBtn.addEventListener("click", function () {
            state.view = state.view === "params" ? "editor" : "params";
            render();
        });

        els.regenerateBtn.addEventListener("click", function () {
            if (state.locked) return;
            els.code.value = generateCode();
            markDirty();
        });

        els.title.addEventListener("input", function () {
            state.test.title = els.title.value;
            markDirty();
        });
        els.description.addEventListener("input", function () {
            state.test.description = els.description.value;
            markDirty();
        });
        els.code.addEventListener("input", function () {
            var v = els.code.value.replace(/\D/g, "").slice(0, 6);
            if (els.code.value !== v) els.code.value = v;
            state.test.code = v;
            markDirty();
        });

        var params = new URLSearchParams(window.location.search);
        var id = params.get("id");

        Auth.requireAuth()
            .then(function (session) {
                if (!session) return;
                if (id) {
                    loadTest(id)
                        .then(function () {
                            state.dirty = false;
                            if (state.questions.length > 0)
                                state.selectedIndex = 0;
                            render();
                        })
                        .catch(function (err) {
                            Toast.error(
                                "Ошибка загрузки: " + (err.message || err),
                            );
                        });
                } else {
                    state.test.code = generateCode();
                    state.dirty = false;
                    render();
                }
            })
            .catch(function (err) {
                Toast.error("Ошибка авторизации: " + (err.message || err));
            });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
