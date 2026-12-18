// ============================================================
// РЕЗУЛЬТАТЫ: СТУДЕНТ (result.html) И ПРЕПОДАВАТЕЛЬ (teacher-results.html)
// Требует: supabase-client.js, utils.js, toast.js, auth.js
// ============================================================
(function () {
    "use strict";

    var TYPE_NAMES = {
        1: "Один верный вариант",
        2: "Несколько верных вариантов",
        3: "Ввод текста",
        4: "Пропущенные буквы",
        5: "Знаки препинания",
        6: "Математика",
    };

    function gradeBadgeClass(grade) {
        if (grade === "отлично") return "badge badge-success";
        if (grade === "хорошо") return "badge badge-default";
        if (grade === "удовлетворительно") return "badge badge-warning";
        return "badge badge-destructive";
    }

    // ============================================================
    // СТРАНИЦА РЕЗУЛЬТАТА СТУДЕНТА
    // ============================================================
    function initStudentResult() {
        var root = document.getElementById("result-root");
        if (!root) return;

        var params = new URLSearchParams(window.location.search);
        var attemptId = params.get("attempt");

        if (!attemptId) {
            renderError(root, "В ссылке нет идентификатора попытки.");
            return;
        }

        Utils.clear(root);
        root.appendChild(
            Utils.el("p", {
                className: "text-muted",
                text: "Загрузка результата...",
            }),
        );

        window.supabaseClient
            .rpc("get_attempt_result", {
                p_attempt_id: attemptId,
            })
            .then(function (res) {
                if (res.error) throw res.error;
                var data = res.data;
                if (!data || data.error) {
                    throw new Error(
                        (data && data.error) || "Результат не найден",
                    );
                }
                renderStudentResult(root, data);
            })
            .catch(function (err) {
                renderError(
                    root,
                    "Ошибка загрузки результата: " + (err.message || err),
                );
            });
    }

    function renderStudentResult(root, data) {
        Utils.clear(root);

        var gradeCls = gradeBadgeClass(data.grade);

        var card = Utils.el("div", { className: "card" }, [
            Utils.el("div", { className: "card-header" }, [
                Utils.el("p", {
                    className: "text-sm text-muted",
                    text: data.test_title || "Тест",
                }),
                Utils.el("h1", {
                    className: "card-title",
                    text: "Результат тестирования",
                }),
            ]),
            Utils.el("div", { className: "card-content flex flex-col gap-4" }, [
                // Персональные данные
                Utils.el("div", { className: "flex flex-col gap-1" }, [
                    Utils.el("span", {
                        className: "text-sm text-muted",
                        text: "ФИО",
                    }),
                    Utils.el("span", {
                        className: "text-lg font-semibold",
                        text: data.fio,
                    }),
                ]),
                Utils.el("div", { className: "flex flex-col gap-1" }, [
                    Utils.el("span", {
                        className: "text-sm text-muted",
                        text: "Группа",
                    }),
                    Utils.el("span", {
                        className: "text-lg font-semibold",
                        text: data.group_name,
                    }),
                ]),

                // Крупный результат
                Utils.el(
                    "div",
                    {
                        className: "text-center",
                        style: "padding:1.5rem 0; border-top:1px solid hsl(var(--border)); border-bottom:1px solid hsl(var(--border));",
                    },
                    [
                        Utils.el("div", {
                            className: "text-3xl font-bold",
                            style: "font-size:3rem; line-height:1;",
                            text: data.percent + "%",
                        }),
                        Utils.el("div", { className: "mt-2" }, [
                            Utils.el("span", {
                                className: gradeCls,
                                text: data.grade,
                            }),
                        ]),
                        Utils.el("p", {
                            className: "text-muted mt-2",
                            text:
                                "Баллы: " +
                                data.score +
                                " из " +
                                data.max_score,
                        }),
                    ],
                ),

                // Длительность и дата
                Utils.el("div", { className: "flex justify-between text-sm" }, [
                    Utils.el("span", {
                        className: "text-muted",
                        text: "Длительность",
                    }),
                    Utils.el("span", {
                        className: "font-semibold",
                        text: Utils.formatDuration(data.duration_seconds),
                    }),
                ]),
                Utils.el("div", { className: "flex justify-between text-sm" }, [
                    Utils.el("span", {
                        className: "text-muted",
                        text: "Завершено",
                    }),
                    Utils.el("span", {
                        className: "font-semibold",
                        text: Utils.formatDate(data.finished_at),
                    }),
                ]),
            ]),
        ]);

        root.appendChild(card);

        // Сводка по вопросам (без правильных ответов)
        if (Array.isArray(data.summary) && data.summary.length > 0) {
            var summaryCard = Utils.el("div", { className: "card mt-4" }, [
                Utils.el("div", { className: "card-header" }, [
                    Utils.el("h2", {
                        className: "card-title",
                        text: "Сводка по вопросам",
                    }),
                ]),
                Utils.el("div", { className: "card-content" }, [
                    buildSummaryTable(data.summary),
                ]),
            ]);
            root.appendChild(summaryCard);
        }

        // Кнопка на главную
        root.appendChild(
            Utils.el("div", { className: "text-center mt-6" }, [
                Utils.el("a", {
                    href: "index.html",
                    className: "btn btn-default",
                    text: "На главную",
                }),
            ]),
        );
    }

    function buildSummaryTable(summary) {
        var wrap = Utils.el("div", { className: "table-wrap" });
        var table = Utils.el("table", { className: "table" });

        var thead = Utils.el("thead", {}, [
            Utils.el("tr", {}, [
                Utils.el("th", { text: "Вопрос" }),
                Utils.el("th", { text: "Балл" }),
                Utils.el("th", { text: "Максимум" }),
            ]),
        ]);

        var tbody = Utils.el("tbody");
        summary.forEach(function (item, i) {
            tbody.appendChild(
                Utils.el("tr", {}, [
                    Utils.el("td", { text: String(i + 1) }),
                    Utils.el("td", { text: String(item.score) }),
                    Utils.el("td", { text: String(item.max_score) }),
                ]),
            );
        });

        table.appendChild(thead);
        table.appendChild(tbody);
        wrap.appendChild(table);
        return wrap;
    }

    function renderError(root, message) {
        Utils.clear(root);
        root.appendChild(
            Utils.el("div", { className: "card" }, [
                Utils.el("div", { className: "card-content text-center" }, [
                    Utils.el("p", {
                        className: "font-semibold",
                        text: "Не удалось загрузить результат",
                    }),
                    Utils.el("p", {
                        className: "text-muted mt-2",
                        text: message,
                    }),
                    Utils.el("div", { className: "mt-4" }, [
                        Utils.el("a", {
                            href: "index.html",
                            className: "btn btn-default",
                            text: "На главную",
                        }),
                    ]),
                ]),
            ]),
        );
    }

    // ============================================================
    // СТРАНИЦА РЕЗУЛЬТАТОВ ДЛЯ ПРЕПОДАВАТЕЛЯ
    // ============================================================
    function initTeacherResults() {
        var root = document.getElementById("teacher-results-root");
        if (!root) return;

        var params = new URLSearchParams(window.location.search);
        var testId = params.get("test");

        if (!testId) {
            renderTeacherError(root, "В ссылке нет идентификатора теста.");
            return;
        }

        Auth.requireAuth()
            .then(function (session) {
                if (!session) return;
                loadTeacherResults(root, testId);
            })
            .catch(function (err) {
                renderTeacherError(
                    root,
                    "Ошибка авторизации: " + (err.message || err),
                );
            });
    }

    function loadTeacherResults(root, testId) {
        Utils.clear(root);
        root.appendChild(
            Utils.el("p", { className: "text-muted", text: "Загрузка..." }),
        );

        var client = Auth.getClient();

        // Сначала загрузим тест (название) — RLS позволит только свой
        client
            .from("tests")
            .select("id, title, code, is_open")
            .eq("id", testId)
            .single()
            .then(function (res) {
                if (res.error) throw res.error;
                return res.data;
            })
            .then(function (test) {
                return client
                    .from("attempts")
                    .select(
                        "id, fio, group_name, score, max_score, percent, grade, started_at, finished_at, duration_seconds",
                    )
                    .eq("test_id", testId)
                    .order("finished_at", { ascending: false })
                    .then(function (attRes) {
                        if (attRes.error) throw attRes.error;
                        renderTeacherResults(root, test, attRes.data || []);
                    });
            })
            .catch(function (err) {
                renderTeacherError(
                    root,
                    "Ошибка загрузки: " + (err.message || err),
                );
            });
    }

    function renderTeacherResults(root, test, attempts) {
        Utils.clear(root);

        // Шапка
        var header = Utils.el(
            "div",
            {
                className: "flex justify-between items-center gap-2",
                style: "flex-wrap:wrap; margin-bottom:1.5rem;",
            },
            [
                Utils.el("div", {}, [
                    Utils.el("h1", {
                        className: "text-2xl font-bold",
                        text: test.title,
                    }),
                    Utils.el("p", {
                        className: "text-sm text-muted",
                        text:
                            "Код: " +
                            test.code +
                            (test.is_open ? " · Открыт" : " · Закрыт"),
                    }),
                ]),
                Utils.el("div", { className: "flex gap-2" }, [
                    Utils.el("a", {
                        href: "teacher.html",
                        className: "btn btn-outline",
                        text: "← К списку тестов",
                    }),
                    Utils.el("button", {
                        className: "btn btn-outline",
                        text: "Обновить",
                        onClick: function () {
                            loadTeacherResults(root, test.id);
                        },
                    }),
                ]),
            ],
        );
        root.appendChild(header);

        if (attempts.length === 0) {
            root.appendChild(
                Utils.el("div", { className: "card" }, [
                    Utils.el("div", { className: "card-content text-center" }, [
                        Utils.el("p", {
                            className: "text-muted",
                            text: "Пока нет завершённых попыток.",
                        }),
                    ]),
                ]),
            );
            return;
        }

        // Таблица попыток
        var wrap = Utils.el("div", { className: "table-wrap" });
        var table = Utils.el("table", { className: "table" });

        var thead = Utils.el("thead", {}, [
            Utils.el("tr", {}, [
                Utils.el("th", { text: "ФИО" }),
                Utils.el("th", { text: "Группа" }),
                Utils.el("th", { text: "Балл" }),
                Utils.el("th", { text: "%" }),
                Utils.el("th", { text: "Оценка" }),
                Utils.el("th", { text: "Дата" }),
                Utils.el("th", { text: "Длительность" }),
                Utils.el("th", { text: "" }),
            ]),
        ]);

        var tbody = Utils.el("tbody");
        attempts.forEach(function (a) {
            var tr = Utils.el("tr", {}, [
                Utils.el("td", { text: a.fio }),
                Utils.el("td", { text: a.group_name }),
                Utils.el("td", { text: a.score + " / " + a.max_score }),
                Utils.el("td", { text: a.percent + "%" }),
                Utils.el("td", {}, [
                    Utils.el("span", {
                        className: gradeBadgeClass(a.grade),
                        text: a.grade,
                    }),
                ]),
                Utils.el("td", { text: Utils.formatDate(a.finished_at) }),
                Utils.el("td", {
                    text: Utils.formatDuration(a.duration_seconds),
                }),
                Utils.el("td", {}, [
                    Utils.el("button", {
                        className: "btn btn-outline btn-sm",
                        text: "Подробнее",
                        onClick: function () {
                            openAttemptDetails(a.id);
                        },
                    }),
                ]),
            ]);
            tbody.appendChild(tr);
        });

        table.appendChild(thead);
        table.appendChild(tbody);
        wrap.appendChild(table);
        root.appendChild(wrap);
    }

    function renderTeacherError(root, message) {
        Utils.clear(root);
        root.appendChild(
            Utils.el("div", { className: "card" }, [
                Utils.el("div", { className: "card-content text-center" }, [
                    Utils.el("p", {
                        className: "font-semibold",
                        text: "Не удалось загрузить результаты",
                    }),
                    Utils.el("p", {
                        className: "text-muted mt-2",
                        text: message,
                    }),
                    Utils.el("div", { className: "mt-4" }, [
                        Utils.el("a", {
                            href: "teacher.html",
                            className: "btn btn-default",
                            text: "← К списку тестов",
                        }),
                    ]),
                ]),
            ]),
        );
    }

    // ============================================================
    // ДИАЛОГ ПОДРОБНОСТЕЙ ПОПЫТКИ
    // ============================================================
    function openAttemptDetails(attemptId) {
        var client = Auth.getClient();

        client
            .rpc("get_attempt_details", {
                p_attempt_id: attemptId,
            })
            .then(function (res) {
                if (res.error) throw res.error;
                var data = res.data;
                if (!data || data.error) {
                    throw new Error(
                        (data && data.error) ||
                            "Не удалось загрузить подробности",
                    );
                }
                renderDetailsDialog(data);
            })
            .catch(function (err) {
                Toast.error("Ошибка: " + (err.message || err));
            });
    }

    function renderDetailsDialog(data) {
        var attempt = data.attempt;
        var details = data.details || [];

        var overlay = Utils.el("div", { className: "dialog-overlay" });
        var dialog = Utils.el("div", {
            className: "dialog",
            role: "dialog",
            "aria-modal": "true",
            style: "max-width:48rem;",
        });

        // Заголовок
        dialog.appendChild(
            Utils.el("div", { className: "dialog-header" }, [
                Utils.el("h3", {
                    className: "dialog-title",
                    text: attempt.fio,
                }),
                Utils.el("p", {
                    className: "dialog-description",
                    text:
                        "Группа: " +
                        attempt.group_name +
                        " · " +
                        attempt.score +
                        " / " +
                        attempt.max_score +
                        " · " +
                        attempt.percent +
                        "% · " +
                        attempt.grade,
                }),
            ]),
        );

        // Содержимое
        var content = Utils.el("div", {
            className: "dialog-content flex flex-col gap-4",
            style: "max-height:60vh; overflow-y:auto;",
        });

        if (details.length === 0) {
            content.appendChild(
                Utils.el("p", {
                    className: "text-muted",
                    text: "Нет данных по вопросам.",
                }),
            );
        } else {
            details.forEach(function (d, i) {
                content.appendChild(renderDetailCard(d, i));
            });
        }
        dialog.appendChild(content);

        // Подвал
        dialog.appendChild(
            Utils.el("div", { className: "dialog-footer" }, [
                Utils.el("button", {
                    className: "btn btn-default",
                    text: "Закрыть",
                    onClick: function () {
                        document.body.removeChild(overlay);
                    },
                }),
            ]),
        );

        overlay.appendChild(dialog);
        overlay.addEventListener("click", function (e) {
            if (e.target === overlay) document.body.removeChild(overlay);
        });
        document.body.appendChild(overlay);
    }

    function renderDetailCard(d, index) {
        var content = d.content || {};
        var correct = d.correct || {};
        var student = d.student_answer || {};

        var scoreBadge;
        if (d.score >= d.max_score) {
            scoreBadge = Utils.el("span", {
                className: "badge badge-success",
                text: d.score + " / " + d.max_score,
            });
        } else if (d.score > 0) {
            scoreBadge = Utils.el("span", {
                className: "badge badge-warning",
                text: d.score + " / " + d.max_score,
            });
        } else {
            scoreBadge = Utils.el("span", {
                className: "badge badge-destructive",
                text: d.score + " / " + d.max_score,
            });
        }

        var header = Utils.el(
            "div",
            {
                className: "flex justify-between items-center gap-2",
                style: "flex-wrap:wrap; margin-bottom:0.5rem;",
            },
            [
                Utils.el(
                    "div",
                    {
                        className: "flex items-center gap-2",
                        style: "flex-wrap:wrap;",
                    },
                    [
                        Utils.el("span", {
                            className: "badge badge-default",
                            text: "Вопрос " + (index + 1),
                        }),
                        Utils.el("span", {
                            className: "badge badge-outline",
                            text: TYPE_NAMES[d.type] || "Тип " + d.type,
                        }),
                    ],
                ),
                scoreBadge,
            ],
        );

        var body = Utils.el("div", { className: "flex flex-col gap-2" });

        // Текст вопроса (для типов 1, 2, 3, 6)
        if (content.text) {
            body.appendChild(
                Utils.el("p", {
                    className: "font-semibold",
                    text: content.text,
                }),
            );
        }

        // Тип 1 и 2: варианты
        if ((d.type === 1 || d.type === 2) && Array.isArray(content.options)) {
            var correctArr =
                d.type === 1
                    ? [correct.correct]
                    : Array.isArray(correct.correct)
                      ? correct.correct
                      : [];
            var selectedArr =
                d.type === 1
                    ? typeof student.selected === "number"
                        ? [student.selected]
                        : []
                    : Array.isArray(student.selected)
                      ? student.selected
                      : [];

            content.options.forEach(function (opt, i) {
                var isCorrect = correctArr.indexOf(i) !== -1;
                var isSelected = selectedArr.indexOf(i) !== -1;
                var mark = "";
                var cls = "text-sm";
                if (isCorrect && isSelected) {
                    mark = "✓ ";
                    cls += " font-semibold";
                } else if (isCorrect) {
                    mark = "✓ (правильный) ";
                    cls += " font-semibold";
                } else if (isSelected) {
                    mark = "✗ (выбран) ";
                }

                body.appendChild(
                    Utils.el("p", { className: cls, text: mark + opt }),
                );
            });
        }

        // Тип 3: текст
        if (d.type === 3) {
            body.appendChild(
                Utils.el("p", {
                    className: "text-sm",
                    text: "Ответ студента: " + (student.text || "—"),
                }),
            );
            body.appendChild(
                Utils.el("p", {
                    className: "text-sm",
                    text:
                        "Допустимые ответы: " +
                        ((correct.accepted || []).join(", ") || "—"),
                }),
            );
        }

        // Тип 4: пропуски
        if (d.type === 4) {
            var blanks = correct.blanks || [];
            var studentBlanks = student.blanks || {};
            blanks.forEach(function (b, bi) {
                body.appendChild(
                    Utils.el("p", {
                        className: "text-sm",
                        text:
                            "Пропуск " +
                            (bi + 1) +
                            ": студент «" +
                            (studentBlanks[b.id] || "") +
                            "», правильно «" +
                            (b.answer || "") +
                            "»",
                    }),
                );
            });
        }

        // Тип 5: знаки
        if (d.type === 5) {
            var punct = correct.punctuation || [];
            var studentPunct = student.punctuation || {};
            punct.forEach(function (p, pi) {
                var gap = p.gap;
                var correctMark = p.mark || "пусто";
                var studentMark = studentPunct[gap] || "пусто";
                body.appendChild(
                    Utils.el("p", {
                        className: "text-sm",
                        text:
                            "Промежуток " +
                            (gap + 1) +
                            ": студент «" +
                            studentMark +
                            "», правильно «" +
                            correctMark +
                            "»",
                    }),
                );
            });
        }

        // Тип 6: LaTeX
        if (d.type === 6) {
            body.appendChild(
                Utils.el("p", {
                    className: "text-sm",
                    text: "Ответ студента (LaTeX): " + (student.latex || "—"),
                }),
            );
            body.appendChild(
                Utils.el("p", {
                    className: "text-sm",
                    text: "Правильный ответ (LaTeX): " + (correct.latex || "—"),
                }),
            );
        }

        return Utils.el(
            "div",
            { className: "card", style: "background:hsl(var(--muted));" },
            [Utils.el("div", { className: "card-content" }, [header, body])],
        );
    }

    // ============================================================
    // ЗАПУСК
    // ============================================================
    function init() {
        // Определяем, на какой странице находимся
        if (document.getElementById("result-root")) {
            initStudentResult();
        }
        if (document.getElementById("teacher-results-root")) {
            initTeacherResults();
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
