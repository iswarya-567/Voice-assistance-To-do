
// ======================================
// ASKME - SMART TASK MANAGEMENT WEBSITE
// ======================================

const $ = id => document.getElementById(id);

let currentUser = null;
let tasks = [];
let selectedDate = localDate();
let calendarDate = new Date();
let currentView = "today";
let selectedCategory = "";
let recognition = null;
let reminderTimer = null;


// DATE HELPERS

function localDate(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatDate(date) {
    return new Date(date + "T00:00:00").toLocaleDateString(
        "en-IN",
        { day: "numeric", month: "short", year: "numeric" }
    );
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


// ======================================
// AUTHENTICATION
// ======================================

function getUsers() {
    return JSON.parse(localStorage.getItem("askme_users") || "[]");
}

function saveUsers(users) {
    localStorage.setItem("askme_users", JSON.stringify(users));
}

function showAuth(type) {
    ["loginForm", "signupForm", "forgotForm"].forEach(id => {
        $(id).classList.add("hidden");
    });

    $("authMessage").textContent = "";

    if (type === "login") {
        $("loginForm").classList.remove("hidden");
    } else if (type === "signup") {
        $("signupForm").classList.remove("hidden");
    } else {
        $("forgotForm").classList.remove("hidden");
    }

    $("loginTab").classList.toggle("active", type === "login");
    $("signupTab").classList.toggle("active", type === "signup");
}

function togglePassword(id, button) {
    const field = $(id);
    field.type = field.type === "password" ? "text" : "password";
    button.textContent = field.type === "password" ? "Show" : "Hide";
}


// SIGN UP

$("signupForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const name = $("signupName").value.trim();
    const phone = $("signupPhone").value.trim();
    const password = $("signupPassword").value;
    const confirm = $("confirmPassword").value;

    if (!/^[0-9]{10}$/.test(phone)) {
        return authMessage("Enter a valid 10-digit phone number.");
    }

    if (password.length < 6) {
        return authMessage("Password must contain at least 6 characters.");
    }

    if (password !== confirm) {
        return authMessage("Passwords do not match.");
    }

    const users = getUsers();

    if (users.some(user => user.phone === phone)) {
        return authMessage("This phone number is already registered.");
    }

    users.push({
        name,
        phone,
        password
    });

    saveUsers(users);

    $("signupForm").reset();
    authMessage("Account created! Please sign in.", true);
    showAuth("login");
    authMessage("Account created! Please sign in.", true);
});


// SIGN IN

$("loginForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const phone = $("loginPhone").value.trim();
    const password = $("loginPassword").value;

    const user = getUsers().find(
        user => user.phone === phone && user.password === password
    );

    if (!user) {
        return authMessage("Incorrect phone number or password.");
    }

    currentUser = user;
    localStorage.setItem("askme_currentUser", user.phone);

    openDashboard();
});


// RESET PASSWORD - DEMO ONLY

$("forgotForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const phone = $("resetPhone").value.trim();
    const password = $("newPassword").value;
    const confirm = $("confirmNewPassword").value;

    if (!/^[0-9]{10}$/.test(phone)) {
        return authMessage("Enter a valid 10-digit number.");
    }

    if (password.length < 6) {
        return authMessage("Password must contain at least 6 characters.");
    }

    if (password !== confirm) {
        return authMessage("Passwords do not match.");
    }

    const users = getUsers();
    const user = users.find(user => user.phone === phone);

    if (!user) {
        return authMessage("Phone number is not registered.");
    }

    user.password = password;
    saveUsers(users);

    $("forgotForm").reset();
    showAuth("login");
    authMessage("Password updated successfully!", true);
});

function authMessage(message, success = false) {
    $("authMessage").textContent = message;
    $("authMessage").style.color = success ? "#299c6b" : "#d9534f";
}


// ======================================
// DASHBOARD
// ======================================

function openDashboard() {
    $("authPage").classList.add("hidden");
    $("dashboard").classList.remove("hidden");

    $("sidebarName").textContent = currentUser.name;
    $("welcomeText").textContent = `Hello, ${currentUser.name}! 👋`;

    tasks = JSON.parse(
        localStorage.getItem("askme_tasks_" + currentUser.phone) || "[]"
    );

    $("locationInput").value =
        localStorage.getItem("askme_location_" + currentUser.phone) || "";

    const savedTheme = localStorage.getItem("askme_theme") || "light";
    setTheme(savedTheme);

    const savedLanguage = localStorage.getItem("askme_language") || "en";
    $("languageSelect").value = savedLanguage;
    applyLanguage(savedLanguage);

    selectedDate = localDate();
    calendarDate = new Date();

    updateDate();
    renderCalendar();
    renderTasks();
    updateStats();
    renderReminders();

    clearInterval(reminderTimer);
    reminderTimer = setInterval(checkDeadlines, 60000);
    checkDeadlines();
}

function logout() {
    localStorage.removeItem("askme_currentUser");

    currentUser = null;
    tasks = [];

    clearInterval(reminderTimer);

    $("dashboard").classList.add("hidden");
    $("authPage").classList.remove("hidden");

    $("loginForm").reset();
    $("loginPassword").value = "";

    showAuth("login");
}

function updateDate() {
    $("currentDate").textContent = new Date().toLocaleDateString(
        "en-IN",
        {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }
    );
}


// ======================================
// SAVE TASKS
// ======================================

function saveTasks() {
    if (!currentUser) return;

    localStorage.setItem(
        "askme_tasks_" + currentUser.phone,
        JSON.stringify(tasks)
    );

    updateStats();
    renderCalendar();
    renderReminders();
}


// ======================================
// ADD TASK
// ======================================

function openTaskForm() {
    $("taskFormBox").classList.remove("hidden");

    if (!$("taskDate").value) {
        $("taskDate").value = selectedDate;
    }

    $("taskTitle").focus();
}

function closeTaskForm() {
    $("taskFormBox").classList.add("hidden");
    $("taskForm").reset();
}

$("taskForm").addEventListener("submit", function(e) {
    e.preventDefault();

    const title = $("taskTitle").value.trim();

    if (!title) return;

    const deadline = $("taskDeadline").value;

    if (deadline && new Date(deadline).getTime() <= Date.now()) {
        alert("Please choose a future deadline.");
        return;
    }

    const task = {
        id: Date.now() + Math.random().toString(16).slice(2),
        title,
        date: $("taskDate").value,
        deadline,
        category: $("taskCategory").value,
        priority: $("taskPriority").value,
        notes: $("taskNotes").value.trim(),
        completed: false,
        notified: false,
        createdAt: new Date().toISOString()
    };

    tasks.push(task);

    selectedDate = task.date;
    calendarDate = new Date(task.date + "T00:00:00");

    saveTasks();
    closeTaskForm();
    renderTasks();

    alert("Your task has been added successfully! 🎉");
});


// ======================================
// TASK FILTERING AND DISPLAY
// ======================================

function navigate(view, button) {
    currentView = view;
    selectedCategory = "";

    document.querySelectorAll(".side-link").forEach(link => {
        link.classList.remove("active");
    });

    if (button) button.classList.add("active");

    const titles = {
        today: "Today's Activities",
        all: "All Your Tasks",
        upcoming: "Upcoming Activities",
        completed: "Completed Tasks"
    };

    $("taskHeading").textContent = titles[view] || "Your Tasks";

    renderTasks();
}

function filterList(category) {
    currentView = "category";
    selectedCategory = category;

    $("taskHeading").textContent = category + " Tasks";
    renderTasks();
}

function renderTasks() {
    const container = $("taskList");
    const search = $("searchTask").value.toLowerCase();

    let filtered = tasks.filter(task => {
        if (currentView === "today") {
            return task.date === selectedDate;
        }

        if (currentView === "all") return true;

        if (currentView === "completed") return task.completed;

        if (currentView === "upcoming") {
            return !task.completed && task.date >= localDate();
        }

        if (currentView === "category") {
            return task.category === selectedCategory;
        }

        return true;
    });

    filtered = filtered.filter(task =>
        task.title.toLowerCase().includes(search) ||
        task.category.toLowerCase().includes(search)
    );

    filtered.sort((a, b) => {
        if (a.completed !== b.completed) {
            return Number(a.completed) - Number(b.completed);
        }
        return (a.deadline || "").localeCompare(b.deadline || "");
    });

    $("listTitle").textContent =
        currentView === "today" ? "Your Tasks" : $("taskHeading").textContent;

    $("taskDateLabel").textContent =
        currentView === "today" ? formatDate(selectedDate) : "";

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span>🌻</span>
                <h3>No tasks found!</h3>
                <p>Add a new activity to get started.</p>
            </div>`;
        return;
    }

    container.innerHTML = filtered.map(task => {
        const deadlineText = task.deadline
            ? new Date(task.deadline).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit"
            })
            : "No deadline";

        const overdue = !task.completed &&
            task.deadline &&
            new Date(task.deadline).getTime() < Date.now();

        return `
            <div class="task-item ${task.completed ? "completed" : ""}">
                <input type="checkbox"
                    ${task.completed ? "checked" : ""}
                    onchange="toggleTask('${task.id}')"
                    aria-label="Complete task">

                <div class="task-info">
                <strong>
                    ${escapeHTML(
                        task.nativeTitle &&
                        task.nativeLanguage === $("languageSelect").value
                        ? task.nativeTitle
                        : task.title
                    )}
                </strong>
                
                ${task.nativeTitle ? `
                    <p>English: ${escapeHTML(task.title)}</p>
                ` : ""}

                    <p>📅 ${formatDate(task.date)} |
                       ⏰ ${escapeHTML(deadlineText)}</p>

                    ${task.notes ? `<p>${escapeHTML(task.notes)}</p>` : ""}

                    <div class="task-meta">
                        <span class="tag">${escapeHTML(task.category)}</span>
                        <span class="tag ${task.priority === "High" ? "priority-high" : ""}">
                            ${escapeHTML(task.priority)} Priority
                        </span>
                        ${overdue ? '<span class="tag priority-high">Overdue</span>' : ""}
                    </div>
                </div>

                <button class="delete-btn"
                    onclick="deleteTask('${task.id}')"
                    title="Delete task"
                    aria-label="Delete task">🗑</button>
            </div>`;
    }).join("");
}


// ======================================
// COMPLETE AND DELETE
// ======================================

function toggleTask(id) {
    const task = tasks.find(task => task.id === id);

    if (!task) return;

    task.completed = !task.completed;

    saveTasks();
    renderTasks();
}

function deleteTask(id) {
    if (!confirm("Are you sure you want to delete this task?")) return;

    tasks = tasks.filter(task => task.id !== id);

    saveTasks();
    renderTasks();
}


// ======================================
// STATISTICS AND PROGRESS
// ======================================

function updateStats() {
    const total = tasks.length;
    const completed = tasks.filter(task => task.completed).length;
    const pending = total - completed;

    const overdue = tasks.filter(task =>
        !task.completed &&
        task.deadline &&
        new Date(task.deadline).getTime() < Date.now()
    ).length;

    $("totalCount").textContent = total;
    $("completedCount").textContent = completed;
    $("pendingCount").textContent = pending;
    $("overdueCount").textContent = overdue;

    const percentage = total ? Math.round(completed / total * 100) : 0;

    $("progressBar").style.width = percentage + "%";
    $("progressText").textContent = percentage + "% completed";
}


// ======================================
// CALENDAR
// ======================================

function renderCalendar() {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    $("calendarMonth").textContent =
        calendarDate.toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric"
        });

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    let html = weekdays.map(day =>
        `<div class="calendar-day weekday">${day}</div>`
    ).join("");

    for (let i = 0; i < firstDay; i++) {
        html += "<div></div>";
    }

    for (let day = 1; day <= totalDays; day++) {
        const date = localDate(new Date(year, month, day));

        const hasTasks = tasks.some(task => task.date === date);

        html += `
            <button class="calendar-day
                ${date === selectedDate ? "selected" : ""}
                ${date === localDate() ? "today" : ""}
                ${hasTasks ? "has-tasks" : ""}"
                onclick="selectDate('${date}')">
                ${day}
            </button>`;
    }

    $("calendarGrid").innerHTML = html;
}

function changeMonth(direction) {
    calendarDate.setMonth(calendarDate.getMonth() + direction);
    renderCalendar();
}

function selectDate(date) {
    selectedDate = date;
    currentView = "today";
    selectedCategory = "";

    $("taskHeading").textContent = "Selected Day Activities";

    renderCalendar();
    renderTasks();
}


// ======================================
// REMINDERS
// ======================================

function renderReminders() {
    const container = $("reminderList");

    const upcoming = tasks
        .filter(task => !task.completed && task.deadline)
        .sort((a, b) => a.deadline.localeCompare(b.deadline))
        .slice(0, 5);

    if (!upcoming.length) {
        container.innerHTML = `
            <div class="empty-state">
                <span>🔔</span>
                <p>No upcoming reminders.</p>
            </div>`;
        return;
    }

    container.innerHTML = upcoming.map(task => `
        <div class="reminder-item">
            <strong>${escapeHTML(task.title)}</strong>
            <small>${new Date(task.deadline).toLocaleString("en-IN")}</small>
        </div>
    `).join("");
}

async function requestNotifications() {
    if (!("Notification" in window)) {
        alert("Your browser does not support notifications.");
        return;
    }

    const permission = await Notification.requestPermission();

    if (permission === "granted") {
        alert("Notifications enabled! 🔔");
        checkDeadlines();
    } else {
        alert("Notification permission was not granted.");
    }
}

function checkDeadlines() {
    if (!currentUser) return;

    const now = Date.now();
    let changed = false;

    tasks.forEach(task => {
        if (!task.completed && task.deadline && !task.notified) {
            const deadline = new Date(task.deadline).getTime();

            // Notify when deadline is reached.
            if (deadline <= now) {
                task.notified = true;
                changed = true;

                if ("Notification" in window &&
                    Notification.permission === "granted") {
                    new Notification("AskMe Reminder 🔔", {
                        body: "Deadline reached: " + task.title
                    });
                }
            }
        }
    });

    if (changed) {
        saveTasks();
        renderTasks();
    }
}



// ======================================
// ASKME MULTILINGUAL VOICE ASSISTANT
// ======================================

const languageCodes = {
    en: "en-IN",
    ta: "ta-IN",
    hi: "hi-IN",
    te: "te-IN",
    ml: "ml-IN",
    kn: "kn-IN",
    bn: "bn-IN",
    mr: "mr-IN"
};

// Translate spoken text into English
async function translateToEnglish(text, language) {

    if (language === "en") return text;

    const url =
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}` +
        `&langpair=${language}|en`;

    try {
        const response = await fetch(url);

        if (!response.ok) throw new Error("Translation unavailable");

        const data = await response.json();

        if (
            data.responseStatus !== 200 ||
            !data.responseData?.translatedText
        ) {
            throw new Error("Translation failed");
        }

        return data.responseData.translatedText;

    } catch (error) {
        console.error("Translation error:", error);
        return null;
    }
}


// Start voice assistant
function startVoice() {

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        $("voiceStatus").textContent =
            "Voice recognition is unavailable. Please use Chrome.";
        return;
    }

    const selectedLanguage = $("languageSelect").value;

    recognition = new SpeechRecognition();

    recognition.lang = languageCodes[selectedLanguage] || "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {

        $("voiceButton").classList.add("listening");

        $("voiceButton").textContent = "🔴 Listening...";

        $("voiceStatus").textContent =
            "Speak naturally in your selected language...";
    };

    recognition.onresult = async (event) => {

        const originalText =
            event.results[0][0].transcript.trim();

        $("voiceStatus").textContent =
            "You said: " + originalText +
            " | Translating...";

        await processMultilingualTask(
            originalText,
            selectedLanguage
        );
    };

    recognition.onerror = (event) => {

        $("voiceStatus").textContent =
            "Microphone or voice recognition error: " +
            event.error;
    };

    recognition.onend = () => {

        $("voiceButton").classList.remove("listening");

        $("voiceButton").textContent =
            "🎙 Start Voice Assistant";
    };

    try {
        recognition.start();
    } catch (error) {
        $("voiceStatus").textContent =
            "Please wait and try again.";
    }
}


// Extract date from translated English text
function extractTaskDate(text) {

    const normalized = text.toLowerCase();

    const date = new Date();

    if (/\bday after tomorrow\b/.test(normalized)) {
        date.setDate(date.getDate() + 2);
    } else if (/\btomorrow\b/.test(normalized)) {
        date.setDate(date.getDate() + 1);
    }

    return localDate(date);
}


// Extract time from translated English text
function extractTaskDeadline(text, taskDate) {

    const match = text.match(
        /\b(?:at|by)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i
    );

    if (!match) return "";

    let hours = parseInt(match[1]);
    const minutes = parseInt(match[2] || "0");
    const period = (match[3] || "").toLowerCase();

    if (hours > 23 || minutes > 59) return "";

    if (period === "pm" && hours < 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;

    if (hours > 23) return "";

    const [year, month, day] = taskDate.split("-").map(Number);

    const deadline = new Date(
        year, month - 1, day, hours, minutes
    );

    return localDate(deadline) + "T" +
        String(hours).padStart(2, "0") + ":" +
        String(minutes).padStart(2, "0");
}


// Process voice and automatically save task
async function processMultilingualTask(originalText, language) {

    $("voiceStatus").textContent =
        "Converting your speech into English... 🌐";

    const englishText = await translateToEnglish(
        originalText,
        language
    );

    const translationAvailable = englishText !== null;

    const finalEnglishText = (
        englishText || originalText
    ).trim();

    if (!finalEnglishText) {
        $("voiceStatus").textContent =
            "No task detected. Please try again.";
        return;
    }

    const taskDate = extractTaskDate(finalEnglishText);

    const deadline = extractTaskDeadline(
        finalEnglishText,
        taskDate
    );

    const task = {

        id: Date.now() + Math.random().toString(16).slice(2),

        // English version
        title: finalEnglishText,

        // Original mother tongue version
        nativeTitle: originalText,

        nativeLanguage: language,

        date: taskDate,

        deadline: deadline,

        category: "Personal",

        priority: "Medium",

        notes: "Created using multilingual voice assistant.",

        completed: false,

        notified: false,

        createdAt: new Date().toISOString()
    };

    // Automatically add task
    tasks.push(task);

    selectedDate = taskDate;

    calendarDate = new Date(taskDate + "T00:00:00");

    currentView = "today";

    saveTasks();

    renderCalendar();

    renderTasks();

    $("voiceStatus").textContent =
        translationAvailable
        ? "✅ Task added successfully! " +
          "English: " + finalEnglishText
        : "⚠️ Translation unavailable. Your original task was saved.";

    $("taskHeading").textContent = "Your Tasks";
}



// ======================================
// LOCATION
// ======================================

function saveLocation() {
    const location = $("locationInput").value.trim();

    if (!location) {
        alert("Please enter your location.");
        return;
    }

    localStorage.setItem(
        "askme_location_" + currentUser.phone,
        location
    );

    alert("Location saved successfully!");
}

function getLocation() {
    if (!navigator.geolocation) {
        alert("Location is not supported by your browser.");
        return;
    }

    if (!window.isSecureContext) {
        alert("Automatic location requires HTTPS or localhost. You can enter your location manually.");
        return;
    }

    navigator.geolocation.getCurrentPosition(
        async position => {
            const { latitude, longitude } = position.coords;

            $("locationInput").value =
                `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

            saveLocation();

        },
        error => {
            alert("Location unavailable. Please enter it manually.");
        }
    );
}


// ======================================
// THEME
// ======================================

function setTheme(theme) {
    document.body.classList.toggle("dark", theme === "dark");

    localStorage.setItem("askme_theme", theme);

    if ($("settingsTheme")) {
        $("settingsTheme").value = theme;
    }
}

function toggleTheme() {
    const isDark = document.body.classList.contains("dark");
    setTheme(isDark ? "light" : "dark");
}


// ======================================
// LANGUAGE OPTIONS
// ======================================

const translations = {
    en: {
        today: "Today's Activities",
        all: "All Your Tasks",
        upcoming: "Upcoming Activities",
        completed: "Completed Tasks",
        voice: "Start Voice Assistant",
        newTask: "New Task",
        search: "Search tasks..."
    },
    ta: {
        today: "இன்றைய செயல்கள்",
        all: "அனைத்து பணிகள்",
        upcoming: "வரவிருக்கும் பணிகள்",
        completed: "முடிக்கப்பட்ட பணிகள்",
        voice: "குரல் உதவியாளர்",
        newTask: "புதிய பணி",
        search: "பணிகளைத் தேடுங்கள்..."
    },
    hi: {
        today: "आज की गतिविधियाँ",
        all: "सभी कार्य",
        upcoming: "आने वाले कार्य",
        completed: "पूरे किए गए कार्य",
        voice: "वॉइस असिस्टेंट शुरू करें",
        newTask: "नया कार्य",
        search: "कार्य खोजें..."
    },
    te: {
        today: "నేటి కార్యకలాపాలు",
        all: "అన్ని పనులు",
        upcoming: "రాబోయే పనులు",
        completed: "పూర్తయిన పనులు",
        voice: "వాయిస్ అసిస్టెంట్",
        newTask: "కొత్త పని",
        search: "పనులను వెతకండి..."
    },
    ml: {
        today: "ഇന്നത്തെ പ്രവർത്തനങ്ങൾ",
        all: "എല്ലാ ജോലികളും",
        upcoming: "വരാനിരിക്കുന്ന ജോലികൾ",
        completed: "പൂർത്തിയായ ജോലികൾ",
        voice: "വോയ്സ് അസിസ്റ്റന്റ്",
        newTask: "പുതിയ ജോലി",
        search: "ജോലികൾ തിരയുക..."
    }
};

function applyLanguage(lang) {
    const t = translations[lang] || translations.en;

    $("taskHeading").textContent = t.today;
    $("voiceButton").textContent = "🎙 " + t.voice;
    $("searchTask").placeholder = t.search;

    document.querySelector(".add-btn").textContent = "+ " + t.newTask;
}

function changeLanguage() {
    const lang = $("languageSelect").value;

    localStorage.setItem("askme_language", lang);
    applyLanguage(lang);

    if (recognition) {
        recognition.lang = {
            en: "en-IN",
            ta: "ta-IN",
            hi: "hi-IN",
            te: "te-IN",
            ml: "ml-IN"
        }[lang];
    }
}
renderTasks();

function changeLanguageFromSettings(lang) {
    $("languageSelect").value = lang;
    changeLanguage();
}


// ======================================
// SETTINGS
// ======================================

function openSettings() {
    $("settingsModal").classList.remove("hidden");

    $("settingsTheme").value =
        localStorage.getItem("askme_theme") || "light";

    $("settingsLanguage").value =
        localStorage.getItem("askme_language") || "en";

    $("settingsLocation").value = $("locationInput").value;
}

function closeSettings() {
    $("settingsModal").classList.add("hidden");
}

function saveSettings() {
    setTheme($("settingsTheme").value);

    $("languageSelect").value = $("settingsLanguage").value;
    changeLanguage();

    $("locationInput").value = $("settingsLocation").value;

    saveLocation();
    closeSettings();
}


// ======================================
// AUTOMATIC LOGIN SESSION CHECK
// ======================================

window.addEventListener("DOMContentLoaded", function() {
    const phone = localStorage.getItem("askme_currentUser");

    if (phone) {
        const user = getUsers().find(user => user.phone === phone);

        if (user) {
            currentUser = user;
            openDashboard();
        } else {
            localStorage.removeItem("askme_currentUser");
        }
    }

    // Default task date
    $("taskDate").value = localDate();
});
