let registerBtn = document.getElementById("registerBtn");
let registerSection = document.getElementById("register");
let registerForm = document.getElementById("registerForm");

let membersList = document.getElementById("membersList");
let historyList = document.getElementById("historyList");
let memberSearch = document.getElementById("memberSearch");

let totalIncome = document.getElementById("totalIncome");
let totalDebt = document.getElementById("totalDebt");

let financeMonth = document.getElementById("financeMonth");
let financeYear = document.getElementById("financeYear");
let monthlyIncome = document.getElementById("monthlyIncome");
let monthlyPayments = document.getElementById("monthlyPayments");

let disciplineInput = document.getElementById("discipline");

let memberModal = document.getElementById("memberModal");
let memberDetails = document.getElementById("memberDetails");
let closeMemberModal = document.getElementById("closeMemberModal");

let members = JSON.parse(localStorage.getItem("members")) || [];
let subscriptions = JSON.parse(localStorage.getItem("subscriptions")) || [];

let editingMemberId = null;
let isEditingDetails = false;


// آماده‌سازی اطلاعات اشتراک‌های قبلی
subscriptions = subscriptions.map(function(subscription) {
    if (!Array.isArray(subscription.attendance)) {
        subscription.attendance = Array(20).fill("");
    }
    return subscription;
});


// تبدیل تاریخ و نمایش شمسی
function formatDate(date) {
    if (!date) return "-";

    let gregorianDate = new Date(date + "T12:00:00");

    return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        year: "numeric",
        month: "long",
        day: "numeric"
    }).format(gregorianDate);
}


// تبدیل تاریخ به فرمت ذخیره‌سازی
function dateToISO(date) {
    let year = date.getFullYear();
    let month = String(date.getMonth() + 1).padStart(2, "0");
    let day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


// محاسبه تاریخ پایان اشتراک
function getExpiryDate(startDate) {
    let date = new Date(startDate + "T00:00:00");
    let originalDay = date.getDate();

    date.setDate(1);
    date.setMonth(date.getMonth() + 1);

    let lastDay = new Date(
        date.getFullYear(),
        date.getMonth() + 1,
        0
    ).getDate();

    date.setDate(Math.min(originalDay, lastDay));

    return date;
}


// بررسی پایان اعتبار
function isSubscriptionExpired(subscription) {
    let expiryDate = getExpiryDate(subscription.startDate);

    let today = new Date();
    today.setHours(0, 0, 0, 0);

    return today >= expiryDate;
}


// انتقال اطلاعات قدیمی به ساختار جدید
members = members.map(function(member, index) {
    if (!member.id) {
        member.id = Date.now() + index;
    }

    if (member.plan && member.startDate) {
        let exists = subscriptions.some(function(subscription) {
            return subscription.memberId === member.id;
        });

        if (!exists) {
            subscriptions.push({
                id: Date.now() + index,
                memberId: member.id,
                plan: member.plan,
                price: member.price,
                startDate: member.startDate,
                payment: member.payment,
                paymentDate: "",
                discipline: "",
                attendance: Array(20).fill("")
            });
        }
    }

    return {
        id: member.id,
        fullName: member.fullName,
        phone: member.phone
    };
});


// ذخیره اطلاعات
function saveData() {
    localStorage.setItem("members", JSON.stringify(members));
    localStorage.setItem("subscriptions", JSON.stringify(subscriptions));
}

saveData();


// محاسبه آمار داشبورد
function updateDashboard() {
    document.getElementById("totalMembers").textContent =
        members.length.toLocaleString("fa-IR");

    let activeCount = 0;
    let unpaidCount = 0;
    let income = 0;
    let debt = 0;

    members.forEach(function(member) {
        let memberSubscriptions = subscriptions.filter(function(subscription) {
            return subscription.memberId === member.id;
        });

        memberSubscriptions.sort(function(a, b) {
            return b.startDate.localeCompare(a.startDate);
        });

        let latestSubscription = memberSubscriptions[0];

        if (!latestSubscription) return;

        let expired = isSubscriptionExpired(latestSubscription);

        let usedSessions = latestSubscription.attendance.filter(function(date) {
            return date !== "";
        }).length;

        let completed = usedSessions >= Number(latestSubscription.plan);

        if (!expired && !completed) {
            activeCount++;
        }

        if (latestSubscription.payment === "paid") {
            income += Number(latestSubscription.price) || 0;
        } else {
            unpaidCount++;
            debt += Number(latestSubscription.price) || 0;
        }
    });

    document.getElementById("activeMembers").textContent =
        activeCount.toLocaleString("fa-IR");

    document.getElementById("unpaidMembers").textContent =
        unpaidCount.toLocaleString("fa-IR");

    totalIncome.textContent =
        income.toLocaleString("fa-IR") + " تومان";

    totalDebt.textContent =
        debt.toLocaleString("fa-IR") + " تومان";
}


// گرفتن سال و ماه شمسی
function getJalaliYearMonth(dateString) {
    let date = new Date(dateString + "T12:00:00");

    let parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
        year: "numeric",
        month: "2-digit"
    }).formatToParts(date);

    return {
        year: parts.find(part => part.type === "year").value,
        month: parts.find(part => part.type === "month").value.padStart(2, "0")
    };
}


// تنظیم سال و ماه گزارش مالی
function setupFinanceYear() {
    let currentDate = getJalaliYearMonth(dateToISO(new Date()));
    let currentYear = Number(currentDate.year);

    financeYear.innerHTML = '<option value="">انتخاب سال</option>';

    for (let year = currentYear - 3; year <= currentYear + 1; year++) {
        let option = document.createElement("option");

        option.value = String(year);
        option.textContent = Number(year).toLocaleString("fa-IR");

        financeYear.appendChild(option);
    }

    financeYear.value = currentDate.year;
    financeMonth.value = currentDate.month;
}


// محاسبه درآمد ماهانه شمسی
function updateMonthlyIncome() {
    let selectedMonth = financeMonth.value;
    let selectedYear = financeYear.value;

    let income = 0;
    let paymentCount = 0;

    subscriptions.forEach(function(subscription) {
        if (
            subscription.payment === "paid" &&
            subscription.paymentDate
        ) {
            let paymentDate = getJalaliYearMonth(subscription.paymentDate);

            if (
                paymentDate.month === selectedMonth &&
                paymentDate.year === selectedYear
            ) {
                income += Number(subscription.price) || 0;
                paymentCount++;
            }
        }
    });

    monthlyIncome.textContent =
        income.toLocaleString("fa-IR") + " تومان";

    monthlyPayments.textContent =
        paymentCount.toLocaleString("fa-IR") + " پرداخت ثبت‌شده";
}


// باز و بسته کردن فرم ثبت شاگرد
registerBtn.addEventListener("click", function() {
    editingMemberId = null;
    isEditingDetails = false;

    registerForm.reset();

    registerSection.classList.toggle("show");
});


// نمایش پرونده شاگرد
function showMemberProfile(member) {
    memberDetails.innerHTML = "";

    let title = document.createElement("h3");
    title.textContent = member.fullName;
    memberDetails.appendChild(title);

    let phone = document.createElement("p");
    phone.textContent = "شماره تماس: " + member.phone;
    memberDetails.appendChild(phone);

    let heading = document.createElement("h3");
    heading.textContent = "سوابق اشتراک";
    memberDetails.appendChild(heading);

    let memberSubscriptions = subscriptions.filter(function(subscription) {
        return subscription.memberId === member.id;
    });

    memberSubscriptions.sort(function(a, b) {
        return b.startDate.localeCompare(a.startDate);
    });

    if (memberSubscriptions.length === 0) {
        let message = document.createElement("p");
        message.textContent = "هنوز اشتراکی ثبت نشده است.";
        memberDetails.appendChild(message);
    }

    memberSubscriptions.forEach(function(subscription) {
        let item = document.createElement("div");
        item.className = "profile-subscription";

        let details = [
            "رشته ورزشی: " + (subscription.discipline || "ثبت نشده"),
            "تاریخ شروع: " + formatDate(subscription.startDate),
            "تعداد جلسات: " + subscription.plan,
            "شهریه: " + Number(subscription.price).toLocaleString("fa-IR") + " تومان",
            "وضعیت پرداخت: " + (subscription.payment === "paid" ? "پرداخت شده" : "پرداخت نشده"),
            "تاریخ پرداخت: " + (subscription.paymentDate ? formatDate(subscription.paymentDate) : "-")
        ];

        details.forEach(function(detail) {
            let paragraph = document.createElement("p");
            paragraph.textContent = detail;
            item.appendChild(paragraph);
        });

        memberDetails.appendChild(item);
    });

    memberModal.classList.add("show");
}


// بستن پرونده
closeMemberModal.addEventListener("click", function() {
    memberModal.classList.remove("show");
});


// بستن با کلیک بیرون پنجره
memberModal.addEventListener("click", function(event) {
    if (event.target === memberModal) {
        memberModal.classList.remove("show");
    }
});


// نمایش شاگردان و سوابق
function displayMembers() {
    membersList.innerHTML = "";
    historyList.innerHTML = "";

    let searchText = memberSearch.value.trim().toLowerCase();

    let filteredMembers = members.filter(function(member) {
        let name = String(member.fullName || "").toLowerCase();
        let phone = String(member.phone || "");

        return name.includes(searchText) || phone.includes(searchText);
    });

    filteredMembers.forEach(function(member) {
        let memberSubscriptions = subscriptions.filter(function(subscription) {
            return subscription.memberId === member.id;
        });

        memberSubscriptions.sort(function(a, b) {
            return b.startDate.localeCompare(a.startDate);
        });

        let activeSubscription = memberSubscriptions[0];

        let row = document.createElement("tr");

        let status = "بدون اشتراک";

        if (activeSubscription) {
            let expired = isSubscriptionExpired(activeSubscription);

            let usedSessions = activeSubscription.attendance.filter(function(date) {
                return date !== "";
            }).length;

            let completed = usedSessions >= Number(activeSubscription.plan);

            if (expired) {
                status = "منقضی‌شده";
            } else if (completed) {
                status = "جلسات تمام‌شده";
            } else {
                status = "فعال";
            }
        }

        let values = [
            member.fullName,
            member.phone,
            activeSubscription ? activeSubscription.plan + " جلسه" : "بدون اشتراک",
            activeSubscription
                ? Number(activeSubscription.price).toLocaleString("fa-IR") + " تومان"
                : "-",
            activeSubscription
                ? activeSubscription.payment === "paid" ? "پرداخت شده" : "پرداخت نشده"
                : "-",
            activeSubscription ? formatDate(activeSubscription.startDate) : "-",
            status
        ];

        values.forEach(function(value, index) {
            let cell = document.createElement("td");
            cell.textContent = value;

            if (index === 0) {
                cell.classList.add("member-name");

                cell.addEventListener("click", function() {
                    showMemberProfile(member);
                });
            }

            row.appendChild(cell);
        });

        let actionCell = document.createElement("td");

        // ویرایش اطلاعات شاگرد
        let editBtn = document.createElement("button");

        editBtn.textContent = "ویرایش اطلاعات";
        editBtn.className = "renew-btn";

        editBtn.addEventListener("click", function() {
            editingMemberId = member.id;
            isEditingDetails = true;

            document.getElementById("fullName").value = member.fullName;
            document.getElementById("phone").value = member.phone;

            document.getElementById("discipline").value =
                activeSubscription ? activeSubscription.discipline || "" : "";

            // پر کردن اطلاعات اشتراک فعلی برای ویرایش
            if (activeSubscription) {
                document.getElementById("plan").value = String(activeSubscription.plan || "");
                document.getElementById("price").value = activeSubscription.price || "";
                document.getElementById("payment").value = activeSubscription.payment || "unpaid";
                document.getElementById("startDate").value = activeSubscription.startDate || "";

                const datePicker = document.getElementById("startDatePicker");
                if (datePicker) {
                    datePicker.value = activeSubscription.startDate && window.persianDate
                        ? new persianDate(new Date(activeSubscription.startDate + "T12:00:00").getTime()).format("YYYY/MM/DD")
                        : "";
                }
            } else {
                document.getElementById("plan").value = "";
                document.getElementById("price").value = "";
                document.getElementById("payment").value = "unpaid";
                document.getElementById("startDate").value = "";

                const datePicker = document.getElementById("startDatePicker");
                if (datePicker) datePicker.value = "";
            }

            registerSection.classList.add("show");

            registerForm.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            alert("اطلاعات شاگرد را اصلاح کن و سپس دکمه ثبت را بزن.");
        });

        actionCell.appendChild(editBtn);

        // حذف شاگرد و تمام سوابق مربوط به او
        let deleteBtn = document.createElement("button");

        deleteBtn.textContent = "حذف شاگرد";
        deleteBtn.className = "renew-btn delete-btn";
        deleteBtn.style.marginRight = "6px";

        deleteBtn.addEventListener("click", function() {
            let confirmed = confirm(
                "آیا مطمئنی می‌خواهی «" + member.fullName +
                "» و تمام سوابق اشتراک و حضور و غیابش را حذف کنی؟ این کار قابل بازگشت نیست."
            );

            if (!confirmed) return;

            members = members.filter(function(item) {
                return item.id !== member.id;
            });

            subscriptions = subscriptions.filter(function(subscription) {
                return subscription.memberId !== member.id;
            });

            if (selectedSubscription && selectedSubscription.memberId === member.id) {
                selectedSubscription = null;
                attendanceMember.value = "";
                attendanceGrid.innerHTML = "";
                attendanceStatus.textContent = "";
            }

            saveData();
            displayMembers();
            displayAttendanceMembers();
            updateDashboard();
            updateMonthlyIncome();

            memberModal.classList.remove("show");
            disciplineMembersSection.classList.remove("show");
            disciplineMembersList.innerHTML = "";

            alert("شاگرد و تمام سوابق مربوط به او حذف شدند.");
        });

        actionCell.appendChild(deleteBtn);


        // تمدید اشتراک
        let renewBtn = document.createElement("button");

        renewBtn.textContent = "تمدید اشتراک";
        renewBtn.className = "renew-btn";

        renewBtn.addEventListener("click", function() {
            editingMemberId = member.id;
            isEditingDetails = false;

            registerForm.reset();

            document.getElementById("fullName").value = member.fullName;
            document.getElementById("phone").value = member.phone;

            document.getElementById("discipline").value =
                activeSubscription ? activeSubscription.discipline || "" : "";

            registerSection.classList.add("show");

            registerForm.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        });

        actionCell.appendChild(renewBtn);

        row.appendChild(actionCell);
        membersList.appendChild(row);


        // نمایش سوابق اشتراک
        memberSubscriptions.forEach(function(subscription) {
            let historyRow = document.createElement("tr");

            let historyValues = [
                member.fullName,
                formatDate(subscription.startDate),
                subscription.plan + " جلسه",
                Number(subscription.price).toLocaleString("fa-IR") + " تومان",
                subscription.payment === "paid" ? "پرداخت شده" : "پرداخت نشده"
            ];

            historyValues.forEach(function(value) {
                let cell = document.createElement("td");
                cell.textContent = value;
                historyRow.appendChild(cell);
            });

            // دکمه ثبت پرداخت
            let actionCell = document.createElement("td");

            if (subscription.payment !== "paid") {
                let paymentBtn = document.createElement("button");

                paymentBtn.textContent = "ثبت پرداخت";
                paymentBtn.className = "renew-btn";

                paymentBtn.addEventListener("click", function() {
                    let confirmPayment = confirm("آیا شهریه این اشتراک پرداخت شده است؟");

                    if (!confirmPayment) return;

                    subscription.payment = "paid";
                    subscription.paymentDate = dateToISO(new Date());

                    saveData();

                    displayMembers();
                    updateDashboard();
                    updateMonthlyIncome();

                    alert("پرداخت با موفقیت ثبت شد.");
                });

                actionCell.appendChild(paymentBtn);

            } else {
                actionCell.textContent = "-";
            }

            historyRow.appendChild(actionCell);
            historyList.appendChild(historyRow);
        });
    });
}


// ثبت شاگرد، ویرایش اطلاعات یا تمدید اشتراک
registerForm.addEventListener("submit", function(event) {
    event.preventDefault();

    let fullName = document.getElementById("fullName").value.trim();
    let phone = document.getElementById("phone").value.trim();

    let discipline = disciplineInput.value;

    if (!fullName) {
        alert("نام شاگرد را وارد کن.");
        return;
    }

    if (!discipline) {
        alert("لطفاً رشته ورزشی شاگرد را انتخاب کن.");
        return;
    }

    let member;

    if (editingMemberId !== null) {
        member = members.find(function(item) {
            return item.id === editingMemberId;
        });

        if (!member) {
            alert("شاگرد پیدا نشد.");
            return;
        }

        member.fullName = fullName;
        member.phone = phone;

        // ویرایش اطلاعات فردی و آخرین اشتراک، بدون حذف سوابق قبلی
        if (isEditingDetails) {
            let latestSubscription = subscriptions
                .filter(function(subscription) {
                    return subscription.memberId === member.id;
                })
                .sort(function(a, b) {
                    return b.startDate.localeCompare(a.startDate);
                })[0];

            let plan = document.getElementById("plan").value;
            let price = document.getElementById("price").value;
            let startDate = document.getElementById("startDate").value;
            let paymentStatus = document.getElementById("payment").value;

            if (!plan || !price || !startDate) {
                alert("لطفاً تعداد جلسات، شهریه و تاریخ شروع را کامل کن.");
                return;
            }

            if (latestSubscription) {
                latestSubscription.plan = plan;
                latestSubscription.discipline = discipline;
                latestSubscription.price = price;
                latestSubscription.startDate = startDate;
                latestSubscription.payment = paymentStatus;

                if (paymentStatus === "paid") {
                    if (!latestSubscription.paymentDate) {
                        latestSubscription.paymentDate = dateToISO(new Date());
                    }
                } else {
                    latestSubscription.paymentDate = "";
                }

            } else {
                subscriptions.push({
                    id: Date.now() + 1,
                    memberId: member.id,
                    plan: plan,
                    discipline: discipline,
                    price: price,
                    startDate: startDate,
                    payment: paymentStatus,
                    paymentDate: paymentStatus === "paid" ? dateToISO(new Date()) : "",
                    attendance: Array(20).fill("")
                });
            }

            saveData();

            displayMembers();
            displayAttendanceMembers();
            updateDashboard();
            updateMonthlyIncome();

            registerForm.reset();

            editingMemberId = null;
            isEditingDetails = false;

            registerSection.classList.remove("show");

            alert("اطلاعات شاگرد و اشتراک فعلی با موفقیت ویرایش شد. سوابق اشتراک‌های قبلی حفظ شدند.");
            return;
        }

    } else {
        member = {
            id: Date.now(),
            fullName: fullName,
            phone: phone
        };

        members.push(member);
    }


    // ساخت اشتراک جدید
    let paymentStatus = document.getElementById("payment").value;

    let newSubscription = {
        id: Date.now() + 1,
        memberId: member.id,
        plan: document.getElementById("plan").value,
        discipline: discipline,
        price: document.getElementById("price").value,
        startDate: document.getElementById("startDate").value,
        payment: paymentStatus,
        paymentDate: paymentStatus === "paid" ? dateToISO(new Date()) : "",
        attendance: Array(20).fill("")
    };

    subscriptions.push(newSubscription);

    saveData();

    displayMembers();
    displayAttendanceMembers();
    updateDashboard();
    updateMonthlyIncome();

    attendanceMember.value = "";
    attendanceGrid.innerHTML = "";
    attendanceStatus.textContent = "";

    selectedSubscription = null;

    registerForm.reset();

    editingMemberId = null;
    isEditingDetails = false;

    registerSection.classList.remove("show");

    alert("اطلاعات شاگرد با موفقیت ثبت شد.");
});


// عناصر حضور و غیاب
let attendanceMember = document.getElementById("attendanceMember");
let attendanceGrid = document.getElementById("attendanceGrid");
let saveAttendance = document.getElementById("saveAttendance");
let attendanceStatus = document.getElementById("attendanceStatus");

let selectedSubscription = null;


// پر کردن فهرست شاگردان
function displayAttendanceMembers() {
    attendanceMember.innerHTML = '<option value="">انتخاب شاگرد</option>';

    members.forEach(function(member) {
        let option = document.createElement("option");

        option.value = member.id;
        option.textContent = member.fullName;

        attendanceMember.appendChild(option);
    });
}


// نمایش ۲۰ خانه تاریخ با تقویم شمسی
function displayAttendance() {
    attendanceGrid.innerHTML = "";
    attendanceStatus.textContent = "";

    let memberId = Number(attendanceMember.value);

    let memberSubscriptions = subscriptions.filter(function(subscription) {
        return subscription.memberId === memberId;
    });

    memberSubscriptions.sort(function(a, b) {
        return b.startDate.localeCompare(a.startDate);
    });

    selectedSubscription = memberSubscriptions[0];

    if (!selectedSubscription) {
        attendanceGrid.textContent = "این شاگرد اشتراکی ندارد.";
        return;
    }

    let expired = isSubscriptionExpired(selectedSubscription);

    let usedSessions = selectedSubscription.attendance.filter(function(date) {
        return date !== "";
    }).length;

    let completed = usedSessions >= Number(selectedSubscription.plan);

    let remainingSessions =
        Number(selectedSubscription.plan) - usedSessions;

    let expiryDate = getExpiryDate(selectedSubscription.startDate);
    let expiryText = formatDate(dateToISO(expiryDate));

    if (expired) {
        attendanceStatus.textContent =
            "اعتبار اشتراک تمام شده است | تاریخ پایان: " + expiryText;

    } else if (completed) {
        attendanceStatus.textContent =
            "تمام جلسات استفاده شده است | تاریخ پایان: " + expiryText;

    } else {
        attendanceStatus.textContent =
            "اشتراک فعال است | جلسات باقی‌مانده: " +
            remainingSessions +
            " | تاریخ پایان: " + expiryText;
    }

    for (let i = 0; i < 20; i++) {

        // تاریخ ذخیره‌شده همچنان میلادی است
        let storedDate = selectedSubscription.attendance[i] || "";

        // فیلد نمایشی تقویم شمسی
        let picker = document.createElement("input");
        picker.type = "text";
        picker.id = "attendance-picker-" + i;
        picker.placeholder = "انتخاب تاریخ شمسی";
        picker.readOnly = true;

        // فیلد مخفی برای حفظ فرمت ذخیره‌سازی قبلی
        let input = document.createElement("input");
        input.type = "hidden";
        input.id = "attendance-" + i;
        input.value = storedDate;

        // نمایش تاریخ‌های قبلی به شمسی
        if (storedDate && window.persianDate) {
            picker.value = new persianDate(
                new Date(storedDate + "T12:00:00").getTime()
            ).format("YYYY/MM/DD");
        }

        let isDisabled =
            expired ||
            completed ||
            i >= Number(selectedSubscription.plan);

        picker.disabled = isDisabled;

        attendanceGrid.appendChild(picker);
        attendanceGrid.appendChild(input);

        // فعال‌سازی تقویم شمسی
        if (
            !isDisabled &&
            window.jQuery &&
            window.persianDate &&
            jQuery.fn.persianDatepicker
        ) {
            jQuery(picker).persianDatepicker({
                format: "YYYY/MM/DD",
                autoClose: true,

                calendar: {
                    persian: {
                        locale: "fa"
                    }
                },

                onSelect: function(unixDate) {
                    input.value = new persianDate(unixDate)
                        .toCalendar("gregorian")
                        .toLocale("en")
                        .format("YYYY-MM-DD");
                }
            });
        }
    }
}


// انتخاب شاگرد
attendanceMember.addEventListener("change", function() {
    displayAttendance();
});


// ذخیره تاریخ‌ها
saveAttendance.addEventListener("click", function() {
    if (!selectedSubscription) {
        alert("ابتدا یک شاگرد انتخاب کن.");
        return;
    }

    if (isSubscriptionExpired(selectedSubscription)) {
        alert("اعتبار این اشتراک تمام شده و امکان ویرایش تاریخ‌ها وجود ندارد.");
        return;
    }

    let attendanceDates = [];

    for (let i = 0; i < 20; i++) {
        let input = document.getElementById("attendance-" + i);
        attendanceDates.push(input.value);
    }

    let filledDates = attendanceDates.filter(function(date) {
        return date !== "";
    });

    let uniqueDates = [...new Set(filledDates)];

    if (uniqueDates.length !== filledDates.length) {
        alert("یک تاریخ را نمی‌توان دوبار ثبت کرد.");
        return;
    }

    let plan = Number(selectedSubscription.plan);

    if (filledDates.length > plan) {
        alert("تعداد تاریخ‌های ثبت‌شده بیشتر از تعداد جلسات اشتراک است.");
        return;
    }

    selectedSubscription.attendance = attendanceDates;

    saveData();

    displayAttendance();
    updateDashboard();

    alert("تاریخ‌های حضور ذخیره شدند.");
});


// جست‌وجوی شاگردان
memberSearch.addEventListener("input", function() {
    displayMembers();
});


// تغییر ماه گزارش مالی
financeMonth.addEventListener("change", function() {
    updateMonthlyIncome();
});


// تغییر سال گزارش مالی
financeYear.addEventListener("change", function() {
    updateMonthlyIncome();
});


// نمایش اولیه
setupFinanceYear();

displayAttendanceMembers();
displayMembers();
updateDashboard();
updateMonthlyIncome();


// نمایش شاگردان رشته انتخاب‌شده
const disciplineCards = document.querySelectorAll(".discipline-item");
const disciplineMembersSection = document.getElementById("disciplineMembers");
const disciplineMembersTitle = document.getElementById("disciplineMembersTitle");
const disciplineMembersList = document.getElementById("disciplineMembersList");
const backToDisciplines = document.getElementById("backToDisciplines");

disciplineCards.forEach(function(card) {
    card.addEventListener("click", function() {
        const selectedDiscipline = card.dataset.discipline;

        disciplineMembersTitle.textContent =
            "شاگردان رشته " + selectedDiscipline;

        disciplineMembersList.innerHTML = "";

        const filteredSubscriptions = subscriptions.filter(function(subscription) {
            return subscription.discipline === selectedDiscipline;
        });

        if (filteredSubscriptions.length === 0) {
            disciplineMembersList.innerHTML =
                '<tr><td colspan="5">هنوز شاگردی در این رشته ثبت نشده است.</td></tr>';

        } else {
            filteredSubscriptions.forEach(function(subscription) {
                const member = members.find(function(item) {
                    return item.id === subscription.memberId;
                });

                if (!member) return;

                const row = document.createElement("tr");

                const values = [
                    member.fullName,
                    member.phone || "-",
                    subscription.plan + " جلسه",
                    subscription.payment === "paid" ? "پرداخت شده" : "پرداخت نشده",
                    formatDate(subscription.startDate)
                ];

                values.forEach(function(value, index) {
                    const cell = document.createElement("td");
                    cell.textContent = value;

                    if (index === 0) {
                        cell.classList.add("member-name");

                        cell.addEventListener("click", function() {
                            showMemberProfile(member);
                        });
                    }

                    row.appendChild(cell);
                });

                disciplineMembersList.appendChild(row);
            });
        }

        disciplineMembersSection.classList.add("show");

        disciplineMembersSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    });
});


// بازگشت به رشته‌ها
backToDisciplines.addEventListener("click", function() {
    disciplineMembersSection.classList.remove("show");

    document.getElementById("disciplines").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
});


// راه‌اندازی تقویم شمسی تاریخ شروع
const startDatePicker = document.getElementById("startDatePicker");
const startDateHidden = document.getElementById("startDate");

if (
    startDatePicker &&
    startDateHidden &&
    window.jQuery &&
    window.persianDate &&
    jQuery.fn.persianDatepicker
) {
    jQuery(startDatePicker).persianDatepicker({
        format: "YYYY/MM/DD",
        autoClose: true,

        calendar: {
            persian: {
                locale: "fa"
            }
        },

        onSelect: function(unixDate) {
            const gregorianDate = new persianDate(unixDate)
                .toCalendar("gregorian")
                .toLocale("en")
                .format("YYYY-MM-DD");

            startDateHidden.value = gregorianDate;
        }
    });
}