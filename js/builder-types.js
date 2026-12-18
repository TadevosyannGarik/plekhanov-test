// ============================================================
// РЕДАКТОРЫ ВОПРОСОВ ПО ТИПАМ (1–6) + ПРЕДПРОСМОТР
// Требует: utils.js, MathLive (только для типа 6)
// ============================================================
(function () {
    "use strict";

    var BuilderTypes = {};

    BuilderTypes.TYPE_NAMES = {
        1: "Один верный вариант",
        2: "Несколько верных вариантов",
        3: "Ввод текста",
        4: "Пропущенные буквы",
        5: "Знаки препинания",
        6: "Математика",
    };

    var BLANK_MARKER = "•";
    var PUNCT_MARKS = [",", ".", ";", ":", "—", "!", "?"];

    BuilderTypes.renderEditor = function (q, onChange) {
        if (q.type === 1) return renderEditorType1(q, onChange);
        if (q.type === 2) return renderEditorType2(q, onChange);
        if (q.type === 3) return renderEditorType3(q, onChange);
        if (q.type === 4) return renderEditorType4(q, onChange);
        if (q.type === 5) return renderEditorType5(q, onChange);
        if (q.type === 6) return renderEditorType6(q, onChange);
        return Utils.el("div", { className: "card" }, [
            Utils.el("div", { className: "card-content" }, [
                Utils.el("p", {
                    className: "text-muted",
                    text: "Неизвестный тип вопроса.",
                }),
            ]),
        ]);
    };

    BuilderTypes.renderPreview = function (q) {
        if (q.type === 1) return renderPreviewType1(q);
        if (q.type === 2) return renderPreviewType2(q);
        if (q.type === 3) return renderPreviewType3(q);
        if (q.type === 4) return renderPreviewType4(q);
        if (q.type === 5) return renderPreviewType5(q);
        if (q.type === 6) return renderPreviewType6(q);
        return Utils.el("p", {
            className: "text-muted",
            text: "Предпросмотр недоступен.",
        });
    };

    // ============================================================
    // ТИП 1
    // ============================================================
    function renderEditorType1(q, onChange) {
        var content = q.content_json || {};
        var correct = q.correct_json || {};
        var options = Array.isArray(content.options)
            ? content.options.slice()
            : ["", ""];
        var correctIndex =
            typeof correct.correct === "number" ? correct.correct : -1;

        function commit() {
            q.content_json = { text: textArea.value, options: options.slice() };
            q.correct_json = { correct: correctIndex };
            onChange();
        }

        var wrapper = Utils.el("div", { className: "flex flex-col gap-4" });

        var textArea = Utils.el("textarea", {
            className: "textarea",
            placeholder: "Текст вопроса",
            rows: "2",
        });
        textArea.value = content.text || "";
        textArea.addEventListener("input", commit);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold",
                text: "Текст вопроса",
            }),
        );
        wrapper.appendChild(textArea);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Варианты ответа",
            }),
        );
        var optionsContainer = Utils.el("div", {
            className: "flex flex-col gap-2",
        });

        function renderOptions() {
            Utils.clear(optionsContainer);
            options.forEach(function (opt, i) {
                var radio = Utils.el("input", {
                    type: "radio",
                    name: "correct_" + (q.id || "new"),
                    className: "radio",
                });
                radio.checked = correctIndex === i;
                radio.addEventListener("change", function () {
                    correctIndex = i;
                    commit();
                    renderOptions();
                });

                var input = Utils.el("input", {
                    type: "text",
                    className: "input",
                    placeholder: "Вариант " + (i + 1),
                });
                input.value = opt;
                input.addEventListener("input", function () {
                    options[i] = input.value;
                    commit();
                });

                var removeBtn = Utils.el("button", {
                    type: "button",
                    className: "btn btn-ghost btn-sm",
                    text: "×",
                    title: "Удалить вариант",
                    onClick: function () {
                        if (options.length <= 2) {
                            Toast.error("Должно быть минимум 2 варианта");
                            return;
                        }
                        options.splice(i, 1);
                        if (correctIndex === i) correctIndex = -1;
                        else if (correctIndex > i)
                            correctIndex = correctIndex - 1;
                        commit();
                        renderOptions();
                    },
                });

                optionsContainer.appendChild(
                    Utils.el("div", { className: "flex items-center gap-2" }, [
                        radio,
                        input,
                        removeBtn,
                    ]),
                );
            });

            optionsContainer.appendChild(
                Utils.el("button", {
                    type: "button",
                    className: "btn btn-outline btn-sm",
                    text: "+ Добавить вариант",
                    onClick: function () {
                        options.push("");
                        commit();
                        renderOptions();
                    },
                }),
            );
        }

        renderOptions();
        wrapper.appendChild(optionsContainer);
        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Отметьте радиокнопкой правильный вариант.",
            }),
        );

        return wrapper;
    }

    function renderPreviewType1(q) {
        var content = q.content_json || {};
        var options = Array.isArray(content.options) ? content.options : [];
        var wrapper = Utils.el("div", { className: "flex flex-col gap-2" });

        if (content.text) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-lg font-semibold",
                    text: content.text,
                }),
            );
        }

        options.forEach(function (opt, i) {
            wrapper.appendChild(
                Utils.el("label", { className: "checkbox-row" }, [
                    Utils.el("input", {
                        type: "radio",
                        className: "radio",
                        disabled: "disabled",
                    }),
                    Utils.el("span", { text: opt || "Вариант " + (i + 1) }),
                ]),
            );
        });

        return wrapper;
    }

    // ============================================================
    // ТИП 2
    // ============================================================
    function renderEditorType2(q, onChange) {
        var content = q.content_json || {};
        var correct = q.correct_json || {};
        var options = Array.isArray(content.options)
            ? content.options.slice()
            : ["", "", "", ""];
        var correctArr = Array.isArray(correct.correct)
            ? correct.correct.slice()
            : [];
        var mode = content.mode || "partial";

        function commit() {
            q.content_json = {
                text: textArea.value,
                options: options.slice(),
                mode: mode,
            };
            q.correct_json = { correct: correctArr.slice() };
            onChange();
        }

        var wrapper = Utils.el("div", { className: "flex flex-col gap-4" });

        var textArea = Utils.el("textarea", {
            className: "textarea",
            placeholder: "Текст вопроса",
            rows: "2",
        });
        textArea.value = content.text || "";
        textArea.addEventListener("input", commit);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold",
                text: "Текст вопроса",
            }),
        );
        wrapper.appendChild(textArea);

        var modeSelect = Utils.el("select", { className: "select" }, [
            Utils.el("option", {
                value: "partial",
                text: "Частичный (пропорционально верным)",
            }),
            Utils.el("option", {
                value: "strict",
                text: "Строгий (только полный выбор)",
            }),
        ]);
        modeSelect.value = mode;
        modeSelect.addEventListener("change", function () {
            mode = modeSelect.value;
            commit();
        });

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Режим подсчёта",
            }),
        );
        wrapper.appendChild(modeSelect);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Варианты ответа (отметьте верные)",
            }),
        );
        var optionsContainer = Utils.el("div", {
            className: "flex flex-col gap-2",
        });

        function renderOptions() {
            Utils.clear(optionsContainer);
            options.forEach(function (opt, i) {
                var checkbox = Utils.el("input", {
                    type: "checkbox",
                    className: "checkbox",
                });
                checkbox.checked = correctArr.indexOf(i) !== -1;
                checkbox.addEventListener("change", function () {
                    var idx = correctArr.indexOf(i);
                    if (checkbox.checked && idx === -1) correctArr.push(i);
                    if (!checkbox.checked && idx !== -1)
                        correctArr.splice(idx, 1);
                    commit();
                });

                var input = Utils.el("input", {
                    type: "text",
                    className: "input",
                    placeholder: "Вариант " + (i + 1),
                });
                input.value = opt;
                input.addEventListener("input", function () {
                    options[i] = input.value;
                    commit();
                });

                var removeBtn = Utils.el("button", {
                    type: "button",
                    className: "btn btn-ghost btn-sm",
                    text: "×",
                    title: "Удалить вариант",
                    onClick: function () {
                        if (options.length <= 2) {
                            Toast.error("Должно быть минимум 2 варианта");
                            return;
                        }
                        options.splice(i, 1);
                        correctArr = correctArr
                            .filter(function (x) {
                                return x !== i;
                            })
                            .map(function (x) {
                                return x > i ? x - 1 : x;
                            });
                        commit();
                        renderOptions();
                    },
                });

                optionsContainer.appendChild(
                    Utils.el("div", { className: "flex items-center gap-2" }, [
                        checkbox,
                        input,
                        removeBtn,
                    ]),
                );
            });

            optionsContainer.appendChild(
                Utils.el("button", {
                    type: "button",
                    className: "btn btn-outline btn-sm",
                    text: "+ Добавить вариант",
                    onClick: function () {
                        options.push("");
                        commit();
                        renderOptions();
                    },
                }),
            );
        }

        renderOptions();
        wrapper.appendChild(optionsContainer);
        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Отметьте чекбоксами все верные варианты.",
            }),
        );

        return wrapper;
    }

    function renderPreviewType2(q) {
        var content = q.content_json || {};
        var options = Array.isArray(content.options) ? content.options : [];
        var wrapper = Utils.el("div", { className: "flex flex-col gap-2" });

        if (content.text) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-lg font-semibold",
                    text: content.text,
                }),
            );
        }

        options.forEach(function (opt, i) {
            wrapper.appendChild(
                Utils.el("label", { className: "checkbox-row" }, [
                    Utils.el("input", {
                        type: "checkbox",
                        className: "checkbox",
                        disabled: "disabled",
                    }),
                    Utils.el("span", { text: opt || "Вариант " + (i + 1) }),
                ]),
            );
        });

        return wrapper;
    }

    // ============================================================
    // ТИП 3
    // ============================================================
    function renderEditorType3(q, onChange) {
        var content = q.content_json || {};
        var correct = q.correct_json || {};
        var accepted = Array.isArray(correct.accepted)
            ? correct.accepted.slice()
            : [""];

        function commit() {
            q.content_json = { text: textArea.value };
            q.correct_json = { accepted: accepted.slice() };
            onChange();
        }

        var wrapper = Utils.el("div", { className: "flex flex-col gap-4" });

        var textArea = Utils.el("textarea", {
            className: "textarea",
            placeholder: "Текст вопроса",
            rows: "2",
        });
        textArea.value = content.text || "";
        textArea.addEventListener("input", commit);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold",
                text: "Текст вопроса",
            }),
        );
        wrapper.appendChild(textArea);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Допустимые ответы",
            }),
        );
        var acceptedContainer = Utils.el("div", {
            className: "flex flex-col gap-2",
        });

        function renderAccepted() {
            Utils.clear(acceptedContainer);
            accepted.forEach(function (val, i) {
                var input = Utils.el("input", {
                    type: "text",
                    className: "input",
                    placeholder: "Вариант " + (i + 1),
                });
                input.value = val;
                input.addEventListener("input", function () {
                    accepted[i] = input.value;
                    commit();
                });

                var removeBtn = Utils.el("button", {
                    type: "button",
                    className: "btn btn-ghost btn-sm",
                    text: "×",
                    title: "Удалить",
                    onClick: function () {
                        if (accepted.length <= 1) {
                            Toast.error(
                                "Должен быть минимум один допустимый ответ",
                            );
                            return;
                        }
                        accepted.splice(i, 1);
                        commit();
                        renderAccepted();
                    },
                });

                acceptedContainer.appendChild(
                    Utils.el("div", { className: "flex items-center gap-2" }, [
                        input,
                        removeBtn,
                    ]),
                );
            });

            acceptedContainer.appendChild(
                Utils.el("button", {
                    type: "button",
                    className: "btn btn-outline btn-sm",
                    text: "+ Добавить допустимый ответ",
                    onClick: function () {
                        accepted.push("");
                        commit();
                        renderAccepted();
                    },
                }),
            );
        }

        renderAccepted();
        wrapper.appendChild(acceptedContainer);
        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Сравнение без учёта регистра. Любой из перечисленных ответов будет засчитан.",
            }),
        );

        return wrapper;
    }

    function renderPreviewType3(q) {
        var content = q.content_json || {};
        var wrapper = Utils.el("div", { className: "flex flex-col gap-2" });

        if (content.text) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-lg font-semibold",
                    text: content.text,
                }),
            );
        }

        wrapper.appendChild(
            Utils.el("input", {
                type: "text",
                className: "input",
                placeholder: "Введите ответ...",
                disabled: "disabled",
            }),
        );

        return wrapper;
    }

    // ============================================================
    // ТИП 4: ПРОПУЩЕННЫЕ БУКВЫ
    // ============================================================
    function renderEditorType4(q, onChange) {
        var content = q.content_json || {};
        var correct = q.correct_json || {};

        var segments =
            Array.isArray(content.segments) && content.segments.length > 0
                ? JSON.parse(JSON.stringify(content.segments))
                : [{ type: "text", value: "" }];

        var blanks = Array.isArray(correct.blanks)
            ? JSON.parse(JSON.stringify(correct.blanks))
            : [];

        var blankCounter = 0;
        segments.forEach(function (s) {
            if (s.type === "blank") {
                blankCounter++;
                if (!s.id) s.id = "b" + blankCounter;
            }
        });

        function getBlankAnswer(id) {
            var found = blanks.find(function (b) {
                return b.id === id;
            });
            return found ? found.answer : "";
        }

        function setBlankAnswer(id, answer) {
            var found = blanks.find(function (b) {
                return b.id === id;
            });
            if (found) found.answer = answer;
            else blanks.push({ id: id, answer: answer });
        }

        function commit() {
            var segIds = segments
                .filter(function (s) {
                    return s.type === "blank";
                })
                .map(function (s) {
                    return s.id;
                });
            blanks = blanks.filter(function (b) {
                return segIds.indexOf(b.id) !== -1;
            });

            q.content_json = {
                segments: JSON.parse(JSON.stringify(segments)),
                blank_count: segIds.length,
            };
            q.correct_json = {
                blanks: JSON.parse(JSON.stringify(blanks)),
            };
            onChange();
        }

        function segmentsToText() {
            return segments
                .map(function (s) {
                    return s.type === "text" ? s.value : BLANK_MARKER;
                })
                .join("");
        }

        function textToSegments(newText, oldSegments) {
            var oldBlankIds = oldSegments
                .filter(function (s) {
                    return s.type === "blank";
                })
                .map(function (s) {
                    return s.id;
                });
            var newSegments = [];
            var blankIdx = 0;
            var currentText = "";

            function flushText() {
                if (currentText.length > 0) {
                    newSegments.push({ type: "text", value: currentText });
                    currentText = "";
                }
            }

            for (var i = 0; i < newText.length; i++) {
                var ch = newText[i];
                if (ch === BLANK_MARKER) {
                    flushText();
                    var id =
                        oldBlankIds[blankIdx] ||
                        "b" + (blankCounter + 1 + blankIdx);
                    newSegments.push({ type: "blank", id: id });
                    blankIdx++;
                } else {
                    currentText += ch;
                }
            }
            flushText();

            if (newSegments.length === 0)
                newSegments.push({ type: "text", value: "" });

            var normalized = [];
            newSegments.forEach(function (s) {
                if (s.type === "text" && s.value === "") return;
                if (
                    s.type === "text" &&
                    normalized.length > 0 &&
                    normalized[normalized.length - 1].type === "text"
                ) {
                    normalized[normalized.length - 1].value += s.value;
                } else {
                    normalized.push(s);
                }
            });
            if (normalized.length === 0)
                normalized.push({ type: "text", value: "" });

            return normalized;
        }

        var wrapper = Utils.el("div", { className: "flex flex-col gap-4" });

        wrapper.appendChild(
            Utils.el("div", { className: "text-sm text-muted" }, [
                "Введите слово или фразу. Затем ",
                Utils.el("strong", { text: "выделите мышью букву" }),
                " и нажмите «Пропуск» (или клавишу ",
                Utils.el("code", { text: "−" }),
                "). Выделенная буква превратится в пропуск. Можно сделать несколько пропусков.",
            ]),
        );

        var textArea = Utils.el("textarea", {
            className: "textarea",
            rows: "3",
            placeholder: "Например: Привет, мир!",
        });
        textArea.value = segmentsToText();

        var makeBlankBtn = Utils.el("button", {
            type: "button",
            className: "btn btn-default btn-sm",
            text: "Пропуск",
        });

        var undoBtn = Utils.el("button", {
            type: "button",
            className: "btn btn-outline btn-sm",
            text: "Убрать последний пропуск",
        });

        var clearAllBtn = Utils.el("button", {
            type: "button",
            className: "btn btn-ghost btn-sm",
            text: "Очистить всё",
        });

        var toolbar = Utils.el(
            "div",
            { className: "flex gap-2", style: "flex-wrap:wrap;" },
            [makeBlankBtn, undoBtn, clearAllBtn],
        );

        wrapper.appendChild(textArea);
        wrapper.appendChild(toolbar);

        var blanksContainer = Utils.el("div", {
            className: "flex flex-col gap-2",
        });

        function renderBlanks() {
            Utils.clear(blanksContainer);
            var blankSegs = segments.filter(function (s) {
                return s.type === "blank";
            });
            if (blankSegs.length === 0) {
                blanksContainer.appendChild(
                    Utils.el("p", {
                        className: "text-sm text-muted",
                        text: "Пропусков пока нет. Выделите букву в тексте и нажмите «Пропуск».",
                    }),
                );
                return;
            }

            blankSegs.forEach(function (seg, i) {
                var input = Utils.el("input", {
                    type: "text",
                    className: "input",
                    maxlength: "1",
                    placeholder: "Буква",
                    style: "width:4rem; text-align:center;",
                });
                input.value = getBlankAnswer(seg.id) || "";
                input.addEventListener("input", function () {
                    var v = input.value.slice(0, 1);
                    if (input.value !== v) input.value = v;
                    setBlankAnswer(seg.id, v);
                    commit();
                });

                blanksContainer.appendChild(
                    Utils.el("div", { className: "flex items-center gap-2" }, [
                        Utils.el("span", {
                            className: "badge badge-outline",
                            text: "Пропуск " + (i + 1),
                        }),
                        input,
                        Utils.el("span", {
                            className: "text-sm text-muted",
                            text: "(правильная буква)",
                        }),
                    ]),
                );
            });
        }

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Правильные ответы для пропусков",
            }),
        );
        wrapper.appendChild(blanksContainer);

        function applyBlank() {
            var start = textArea.selectionStart;
            var end = textArea.selectionEnd;
            if (start === end) {
                Toast.error("Выделите одну букву для пропуска");
                return;
            }
            var selected = textArea.value.slice(start, end);
            if (selected.length !== 1) {
                Toast.error("Выделите ровно одну букву");
                return;
            }
            if (selected === BLANK_MARKER) {
                Toast.error("Это уже пропуск");
                return;
            }
            if (!/[а-яёa-z]/i.test(selected)) {
                Toast.error("Выделите букву, а не другой символ");
                return;
            }

            var newText =
                textArea.value.slice(0, start) +
                BLANK_MARKER +
                textArea.value.slice(end);
            var newSegments = textToSegments(newText, segments);

            var markerPos = start;
            var markerIndex = 0;
            for (var i = 0; i < markerPos; i++) {
                if (newText[i] === BLANK_MARKER) markerIndex++;
            }

            var blankCount = 0;
            var newBlankId = null;
            for (var j = 0; j < newSegments.length; j++) {
                if (newSegments[j].type === "blank") {
                    if (blankCount === markerIndex) {
                        newBlankId = newSegments[j].id;
                        break;
                    }
                    blankCount++;
                }
            }

            if (newBlankId) {
                setBlankAnswer(newBlankId, selected);
            }

            segments = newSegments;
            textArea.value = segmentsToText();
            textArea.focus();
            textArea.setSelectionRange(start + 1, start + 1);

            commit();
            renderBlanks();
        }

        makeBlankBtn.addEventListener("click", applyBlank);

        textArea.addEventListener("keydown", function (e) {
            if (e.key === "−" || e.key === "-") {
                e.preventDefault();
                applyBlank();
            }
        });

        undoBtn.addEventListener("click", function () {
            var lastBlankIdx = -1;
            for (var i = segments.length - 1; i >= 0; i--) {
                if (segments[i].type === "blank") {
                    lastBlankIdx = i;
                    break;
                }
            }
            if (lastBlankIdx === -1) {
                Toast.info("Пропусков нет");
                return;
            }
            var blankId = segments[lastBlankIdx].id;
            var answer = getBlankAnswer(blankId);

            segments.splice(lastBlankIdx, 1, {
                type: "text",
                value: answer || "?",
            });

            var merged = [];
            segments.forEach(function (s) {
                if (
                    s.type === "text" &&
                    merged.length > 0 &&
                    merged[merged.length - 1].type === "text"
                ) {
                    merged[merged.length - 1].value += s.value;
                } else {
                    merged.push(s);
                }
            });
            segments =
                merged.length > 0 ? merged : [{ type: "text", value: "" }];

            blanks = blanks.filter(function (b) {
                return b.id !== blankId;
            });

            textArea.value = segmentsToText();
            commit();
            renderBlanks();
        });

        clearAllBtn.addEventListener("click", function () {
            segments = [{ type: "text", value: "" }];
            blanks = [];
            textArea.value = "";
            commit();
            renderBlanks();
        });

        textArea.addEventListener("input", function () {
            segments = textToSegments(textArea.value, segments);
            commit();
            renderBlanks();
        });

        renderBlanks();

        return wrapper;
    }

    function renderPreviewType4(q) {
        var content = q.content_json || {};
        var segments = Array.isArray(content.segments) ? content.segments : [];
        var wrapper = Utils.el("div", { className: "flex flex-col gap-2" });

        if (segments.length === 0) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-muted",
                    text: "Текст не задан",
                }),
            );
            return wrapper;
        }

        var textLine = Utils.el("div", {
            className: "text-lg",
            style: "line-height:2.2; word-wrap:break-word;",
        });

        segments.forEach(function (seg) {
            if (seg.type === "text") {
                textLine.appendChild(document.createTextNode(seg.value));
            } else if (seg.type === "blank") {
                var input = Utils.el("input", {
                    type: "text",
                    className: "input",
                    maxlength: "1",
                    disabled: "disabled",
                    style: "width:1.75rem; height:2rem; padding:0; text-align:center; display:inline-block; margin:0 0.125rem; vertical-align:middle; font-size:1rem;",
                });
                textLine.appendChild(input);
            }
        });

        wrapper.appendChild(textLine);

        return wrapper;
    }

    // ============================================================
    // ТИП 5: ЗНАКИ ПРЕПИНАНИЯ
    // ============================================================

    function parseSentence(text) {
        var trimmed = (text || "").trim();
        if (!trimmed) return { words: [], marks: [] };

        var tokens = [];
        var i = 0;
        var len = trimmed.length;

        while (i < len) {
            var ch = trimmed[i];
            if (/\s/.test(ch)) {
                i++;
                continue;
            }
            if (PUNCT_MARKS.indexOf(ch) !== -1) {
                tokens.push({ type: "mark", value: ch });
                i++;
                continue;
            }
            var word = "";
            while (
                i < len &&
                !/\s/.test(trimmed[i]) &&
                PUNCT_MARKS.indexOf(trimmed[i]) === -1
            ) {
                word += trimmed[i];
                i++;
            }
            if (word) tokens.push({ type: "word", value: word });
        }

        var words = [];
        var marks = [];
        var currentWord = null;
        var pendingMarks = [];

        tokens.forEach(function (tok) {
            if (tok.type === "word") {
                if (currentWord !== null) {
                    words.push(currentWord);
                    marks.push(
                        pendingMarks.length > 0 ? pendingMarks[0] : null,
                    );
                }
                currentWord = tok.value;
                pendingMarks = [];
            } else {
                if (currentWord !== null) {
                    pendingMarks.push(tok.value);
                }
            }
        });

        if (currentWord !== null) {
            words.push(currentWord);
        }

        while (marks.length < words.length - 1) marks.push(null);

        return { words: words, marks: marks };
    }

    function renderEditorType5(q, onChange) {
        var content = q.content_json || {};
        var correct = q.correct_json || {};

        var words = Array.isArray(content.words) ? content.words.slice() : [];
        var punctArr = Array.isArray(correct.punctuation)
            ? JSON.parse(JSON.stringify(correct.punctuation))
            : [];

        function buildSentenceText() {
            if (words.length === 0) return "";
            var parts = [];
            for (var i = 0; i < words.length; i++) {
                parts.push(words[i]);
                if (i < words.length - 1) {
                    var p = null;
                    for (var j = 0; j < punctArr.length; j++) {
                        if (punctArr[j].gap === i) {
                            p = punctArr[j].mark;
                            break;
                        }
                    }
                    if (p) parts.push(p);
                }
            }
            return parts.join(" ");
        }

        var wrapper = Utils.el("div", { className: "flex flex-col gap-4" });

        wrapper.appendChild(
            Utils.el("div", { className: "text-sm text-muted" }, [
                "Введите предложение с правильными знаками препинания. ",
                "Система сама уберёт знаки и запомнит их позиции. ",
                "Допустимые знаки: ",
                Utils.el("code", { text: ", . ; : — ! ?" }),
            ]),
        );

        var textArea = Utils.el("textarea", {
            className: "textarea",
            rows: "2",
            placeholder: "Например: Я люблю Москву, и Санкт-Петербург.",
        });
        textArea.value = buildSentenceText();

        wrapper.appendChild(textArea);

        var gapsContainer = Utils.el("div", {
            className: "flex flex-col gap-2",
        });

        function commit() {
            q.content_json = {
                words: words.slice(),
                gap_count: Math.max(0, words.length - 1),
            };
            q.correct_json = {
                punctuation: JSON.parse(JSON.stringify(punctArr)),
            };
            onChange();
        }

        function rebuildFromText() {
            var parsed = parseSentence(textArea.value);
            words = parsed.words;
            punctArr = parsed.marks.map(function (m, idx) {
                return { gap: idx, mark: m };
            });
            commit();
            renderGaps();
        }

        function renderGaps() {
            Utils.clear(gapsContainer);

            if (words.length < 2) {
                gapsContainer.appendChild(
                    Utils.el("p", {
                        className: "text-sm text-muted",
                        text: "Введите минимум два слова, чтобы появились промежутки для знаков.",
                    }),
                );
                return;
            }

            gapsContainer.appendChild(
                Utils.el("p", {
                    className: "text-sm font-semibold",
                    text: "Промежутки между словами (можно поправить вручную)",
                }),
            );

            for (var i = 0; i < words.length - 1; i++) {
                var mark = null;
                for (var j = 0; j < punctArr.length; j++) {
                    if (punctArr[j].gap === i) {
                        mark = punctArr[j].mark;
                        break;
                    }
                }

                var select = Utils.el("select", {
                    className: "select",
                    style: "max-width:10rem;",
                });
                var opts = [{ value: "", label: "пусто" }].concat(
                    PUNCT_MARKS.map(function (m) {
                        return { value: m, label: m };
                    }),
                );
                opts.forEach(function (o) {
                    select.appendChild(
                        Utils.el("option", { value: o.value, text: o.label }),
                    );
                });
                select.value = mark || "";

                (function (gapIdx, selectEl) {
                    selectEl.addEventListener("change", function () {
                        var val = selectEl.value || null;
                        var found = false;
                        for (var k = 0; k < punctArr.length; k++) {
                            if (punctArr[k].gap === gapIdx) {
                                punctArr[k].mark = val;
                                found = true;
                                break;
                            }
                        }
                        if (!found) punctArr.push({ gap: gapIdx, mark: val });
                        commit();
                    });
                })(i, select);

                gapsContainer.appendChild(
                    Utils.el(
                        "div",
                        {
                            className: "flex items-center gap-2",
                            style: "flex-wrap:wrap;",
                        },
                        [
                            Utils.el("span", {
                                className: "badge badge-outline",
                                text: "Промежуток " + (i + 1),
                            }),
                            Utils.el("span", {
                                className: "text-sm",
                                text: words[i],
                            }),
                            Utils.el("span", {
                                className: "text-muted",
                                text: "→",
                            }),
                            select,
                            Utils.el("span", {
                                className: "text-muted",
                                text: "→",
                            }),
                            Utils.el("span", {
                                className: "text-sm",
                                text: words[i + 1],
                            }),
                        ],
                    ),
                );
            }
        }

        var debounceTimer = null;
        textArea.addEventListener("input", function () {
            if (debounceTimer) clearTimeout(debounceTimer);
            debounceTimer = setTimeout(function () {
                rebuildFromText();
            }, 250);
        });

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Промежутки и знаки",
            }),
        );
        wrapper.appendChild(gapsContainer);

        renderGaps();

        return wrapper;
    }

    function renderPreviewType5(q) {
        var content = q.content_json || {};
        var words = Array.isArray(content.words) ? content.words : [];
        var wrapper = Utils.el("div", { className: "flex flex-col gap-2" });

        if (words.length === 0) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-muted",
                    text: "Предложение не задано",
                }),
            );
            return wrapper;
        }

        var line = Utils.el("div", {
            className: "text-lg",
            style: "line-height:2.2; word-wrap:break-word;",
        });

        words.forEach(function (w, i) {
            line.appendChild(Utils.el("span", { text: w }));
            if (i < words.length - 1) {
                line.appendChild(
                    Utils.el("span", {
                        className: "badge badge-outline",
                        style: "margin:0 0.25rem; cursor:default; min-width:1.5rem; display:inline-block; text-align:center;",
                        text: "·",
                    }),
                );
            }
        });

        wrapper.appendChild(line);

        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Студент кликает по промежутку и выбирает знак или «пусто».",
            }),
        );

        return wrapper;
    }

    // ============================================================
    // ТИП 6: МАТЕМАТИКА (MathLive)
    // ============================================================

    function ensureMathLive() {
        if (
            typeof window.MathLive === "undefined" &&
            typeof window.mathVirtualKeyboard === "undefined"
        ) {
            return false;
        }
        return true;
    }

    function createMathField(initialLatex) {
        var mf = document.createElement("math-field");
        mf.className = "math-field-input";
        mf.style.width = "100%";
        mf.style.minHeight = "3.5rem";
        mf.style.fontSize = "1.25rem";
        mf.style.border = "1px solid hsl(var(--input))";
        mf.style.borderRadius = "calc(var(--radius) - 2px)";
        mf.style.padding = "0.5rem 0.75rem";
        mf.style.backgroundColor = "hsl(var(--background))";
        mf.style.color = "hsl(var(--foreground))";

        mf.mathVirtualKeyboardPolicy = "manual";

        if (initialLatex) {
            mf.value = initialLatex;
        }

        return mf;
    }

    function createKeyboardButton(mathField) {
        var btn = Utils.el("button", {
            type: "button",
            className: "btn btn-outline btn-sm",
            title: "Открыть/закрыть математическую клавиатуру",
            style: "min-width:2.5rem;",
        });

        var svgNS = "http://www.w3.org/2000/svg";
        var svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("width", "18");
        svg.setAttribute("height", "18");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("fill", "none");
        svg.setAttribute("stroke", "currentColor");
        svg.setAttribute("stroke-width", "2");
        svg.setAttribute("stroke-linecap", "round");
        svg.setAttribute("stroke-linejoin", "round");

        var rect = document.createElementNS(svgNS, "rect");
        rect.setAttribute("x", "2");
        rect.setAttribute("y", "4");
        rect.setAttribute("width", "20");
        rect.setAttribute("height", "16");
        rect.setAttribute("rx", "2");
        svg.appendChild(rect);

        var dots = [
            [6, 8],
            [10, 8],
            [14, 8],
            [18, 8],
            [8, 12],
            [12, 12],
            [16, 12],
            [7, 16],
            [12, 16],
            [17, 16],
        ];
        dots.forEach(function (pos) {
            var circle = document.createElementNS(svgNS, "circle");
            circle.setAttribute("cx", String(pos[0]));
            circle.setAttribute("cy", String(pos[1]));
            circle.setAttribute("r", "1");
            circle.setAttribute("fill", "currentColor");
            svg.appendChild(circle);
        });

        btn.appendChild(svg);

        btn.addEventListener("click", function () {
            if (typeof window.mathVirtualKeyboard === "undefined") {
                Toast.error("Математическая клавиатура недоступна");
                return;
            }
            if (window.mathVirtualKeyboard.visible) {
                window.mathVirtualKeyboard.hide();
            } else {
                window.mathVirtualKeyboard.show();
            }
        });

        return btn;
    }

    function renderEditorType6(q, onChange) {
        var content = q.content_json || {};
        var correct = q.correct_json || {};

        var equivalence = content.equivalence === true;
        var correctLatex = correct.latex || "";

        var wrapper = Utils.el("div", { className: "flex flex-col gap-4" });

        if (!ensureMathLive()) {
            wrapper.appendChild(
                Utils.el(
                    "div",
                    {
                        className: "card",
                        style: "border-color:hsl(var(--destructive));",
                    },
                    [
                        Utils.el("div", { className: "card-content" }, [
                            Utils.el("p", {
                                className: "font-semibold",
                                text: "MathLive не загружен",
                            }),
                            Utils.el("p", {
                                className: "text-sm text-muted mt-1",
                                text: "Проверьте подключение скрипта MathLive в builder.html.",
                            }),
                        ]),
                    ],
                ),
            );
            return wrapper;
        }

        var textArea = Utils.el("textarea", {
            className: "textarea",
            placeholder: "Текст вопроса",
            rows: "2",
        });
        textArea.value = content.text || "";

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold",
                text: "Текст вопроса",
            }),
        );
        wrapper.appendChild(textArea);

        wrapper.appendChild(
            Utils.el("label", {
                className: "text-sm font-semibold mt-2",
                text: "Правильный ответ (LaTeX)",
            }),
        );

        var correctField = createMathField(correctLatex);
        var correctKbBtn = createKeyboardButton(correctField);

        var correctRow = Utils.el(
            "div",
            { className: "flex gap-2 items-start" },
            [correctField, correctKbBtn],
        );
        wrapper.appendChild(correctRow);

        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Введите правильный ответ с помощью математической клавиатуры. В базе сохранится LaTeX.",
            }),
        );

        var equivCheckbox = Utils.el("input", {
            type: "checkbox",
            className: "checkbox",
        });
        equivCheckbox.checked = equivalence;
        equivCheckbox.addEventListener("change", function () {
            equivalence = equivCheckbox.checked;
            commit();
        });

        var equivLabel = Utils.el("label", { className: "checkbox-row" }, [
            equivCheckbox,
            Utils.el("span", {
                text: "Считать равными эквивалентные выражения (например, 0.5 = 1/2)",
            }),
        ]);
        wrapper.appendChild(equivLabel);

        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Если включено, при проверке используется Compute Engine MathLive. Студент может ввести 0.5 вместо \\frac{1}{2} — ответ будет засчитан.",
            }),
        );

        function commit() {
            q.content_json = {
                text: textArea.value,
                equivalence: equivalence,
            };
            q.correct_json = {
                latex: correctField.value || "",
            };
            onChange();
        }

        textArea.addEventListener("input", commit);
        correctField.addEventListener("input", commit);

        // Начальную синхронизацию НЕ вызываем: q уже содержит корректные
        // content_json и correct_json из addQuestion / загрузки.
        // onChange будет вызван только при реальных изменениях.

        return wrapper;
    }

    function renderPreviewType6(q) {
        var content = q.content_json || {};
        var wrapper = Utils.el("div", { className: "flex flex-col gap-2" });

        if (content.text) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-lg font-semibold",
                    text: content.text,
                }),
            );
        }

        if (!ensureMathLive()) {
            wrapper.appendChild(
                Utils.el("p", {
                    className: "text-muted",
                    text: "MathLive не загружен",
                }),
            );
            return wrapper;
        }

        var mf = createMathField("");
        mf.readOnly = true;
        mf.style.opacity = "0.7";
        wrapper.appendChild(mf);

        wrapper.appendChild(
            Utils.el("p", {
                className: "text-sm text-muted",
                text: "Студент вводит ответ с помощью математической клавиатуры.",
            }),
        );

        return wrapper;
    }

    // ============================================================
    // ЭКСПОРТ
    // ============================================================
    window.BuilderTypes = BuilderTypes;

    BuilderTypes.ensureMathLive = ensureMathLive;
    BuilderTypes.createMathField = createMathField;
    BuilderTypes.createKeyboardButton = createKeyboardButton;

    BuilderTypes.checkEquivalent = function (studentLatex, correctLatex) {
        return new Promise(function (resolve) {
            if (!ensureMathLive()) {
                resolve(false);
                return;
            }
            try {
                var ce = window.MathLive.ComputeEngine;
                if (!ce) {
                    resolve(false);
                    return;
                }
                var studentExpr = ce.parse(studentLatex || "");
                var correctExpr = ce.parse(correctLatex || "");
                var result = studentExpr.isEqual(correctExpr);
                resolve(result === true);
            } catch (e) {
                console.error("[checkEquivalent]", e);
                resolve(false);
            }
        });
    };
})();
