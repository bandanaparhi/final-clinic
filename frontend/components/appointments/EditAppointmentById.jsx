'use client';

import React, { useEffect, useState } from 'react';
import { useClinicData } from '@/context/AppContext';
import { getAppointmentById, updateAppointment } from '@/services/api';
import EditAppointmentModal from '@/components/appointments/EditAppointmentModal';

/**
 * The Edit Appointment dialog (date, doctor, OPD slot, patient) for screens that only hold an
 * appointment's ID. The full record is read first, so the form never starts from a summary row.
 */
export default function EditAppointmentById({ appointmentId, onClose }) {
  const { doctors, refreshDashboardData } = useClinicData();
  const [appointment, setAppointment] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getAppointmentById(appointmentId)
      .then((apt) => !cancelled && setAppointment(apt))
      .catch((err) => !cancelled && setError(err.message || 'Could not load the appointment.'));
    return () => {
      cancelled = true;
    };
  }, [appointmentId]);

  if (error) {
    return (
      <div role="alert" className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-900 shadow-lg">
        <span>{error}</span>
        <button type="button" onClick={onClose} className="underline cursor-pointer">
          Close
        </button>
      </div>
    );
  }

  return (
    <EditAppointmentModal
      appointment={appointment}
      isOpen={!!appointment}
      onClose={onClose}
      onSave={async (id, updates) => {
        await updateAppointment(id, updates);
        refreshDashboardData();
      }}
      doctors={doctors}
    />
  );
}
