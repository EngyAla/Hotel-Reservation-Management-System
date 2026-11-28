/**
 * Hotel Reservation Management System - Client Side JavaScript
 */

document.addEventListener('DOMContentLoaded', function () {
  // 1. Mobile Sidebar Toggle
  const sidebarToggle = document.getElementById('sidebarToggle');
  const sidebar = document.getElementById('sidebar');

  if (sidebarToggle && sidebar) {
    let backdrop = null;

    sidebarToggle.addEventListener('click', function () {
      sidebar.classList.toggle('show');

      if (sidebar.classList.contains('show')) {
        backdrop = document.createElement('div');
        backdrop.className = 'sidebar-backdrop';
        document.body.appendChild(backdrop);

        backdrop.addEventListener('click', function () {
          sidebar.classList.remove('show');
          if (backdrop && backdrop.parentNode) {
            backdrop.parentNode.removeChild(backdrop);
          }
        });
      } else if (backdrop && backdrop.parentNode) {
        backdrop.parentNode.removeChild(backdrop);
      }
    });
  }

  // 2. Cancellation Confirmation Handler
  const cancelForms = document.querySelectorAll('.cancel-reservation-form');
  cancelForms.forEach(function (form) {
    form.addEventListener('submit', function (e) {
      const client = form.getAttribute('data-client') || 'this client';
      const room = form.getAttribute('data-room') || 'the room';
      const confirmed = window.confirm(
        `Are you sure you want to cancel the reservation for ${client} (Room ${room})?\n\nThis will release the room's availability for these dates.`
      );

      if (!confirmed) {
        e.preventDefault();
      }
    });
  });

  // 3. Dynamic Date Constraints on Create Form
  const startDateInput = document.getElementById('start');
  const endDateInput = document.getElementById('end');

  if (startDateInput && endDateInput) {
    startDateInput.addEventListener('change', function () {
      if (startDateInput.value) {
        // Automatically ensure end date is at least the next day or after start date
        const startDate = new Date(startDateInput.value);
        if (!isNaN(startDate.getTime())) {
          const nextDay = new Date(startDate);
          nextDay.setDate(nextDay.getDate() + 1);
          const minEndDateStr = nextDay.toISOString().split('T')[0];

          endDateInput.min = minEndDateStr;

          if (endDateInput.value && endDateInput.value <= startDateInput.value) {
            endDateInput.value = minEndDateStr;
          }
        }
      }
    });
  }

  // 4. Auto-dismiss alerts after 6 seconds
  const autoDismissAlerts = document.querySelectorAll('.alert-dismissible');
  autoDismissAlerts.forEach(function (alert) {
    setTimeout(function () {
      if (typeof bootstrap !== 'undefined' && bootstrap.Alert) {
        const bsAlert = bootstrap.Alert.getInstance(alert) || new bootstrap.Alert(alert);
        if (bsAlert) {
          bsAlert.close();
        }
      }
    }, 6000);
  });
});
