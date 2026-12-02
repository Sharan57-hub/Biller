import React, { useMemo, useState } from 'react';
import { formatINR, usePos } from '../context/PosContext';
import type { StaffPermissions, StaffRole } from '../types/pos';

type RoleFilter = 'all' | StaffRole;

export const StaffView: React.FC = () => {
  const {
    staff,
    stores,
    addStaffMember,
    deleteStaffMember,
    resetStaffPin,
    toggleStaffPermission,
    toggleStaffShiftStatus,
    showToast,
  } = usePos();

  const [activeRole, setActiveRole] = useState<RoleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(staff[0]?.id ?? null);
  const [pinRevealed, setPinRevealed] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<StaffRole>('Cashier');
  const [newPin, setNewPin] = useState('');
  const [newBranch, setNewBranch] = useState(stores[0]?.name ?? 'Indiranagar Flagship');

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staff.filter((s) => {
      const matchRole = activeRole === 'all' || s.role === activeRole;
      const matchQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.branch.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q);
      return matchRole && matchQ;
    });
  }, [staff, activeRole, searchQuery]);

  const onShiftCount = useMemo(
    () => staff.filter((s) => s.status === 'On Shift').length,
    [staff]
  );

  const topPerformer = useMemo(() => {
    if (staff.length === 0) return null;
    const sorted = [...staff].sort((a, b) => b.sales - a.sales);
    return sorted[0].sales > 0 ? sorted[0] : null;
  }, [staff]);

  const totalStaffSales = useMemo(
    () => staff.reduce((acc, s) => acc + s.sales, 0),
    [staff]
  );

  const selectedMember = staff.find((s) => s.id === selectedId) ?? staff[0] ?? null;

  const handleSaveMember = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      showToast('Enter a staff member name');
      return;
    }
    const created = addStaffMember({
      name: trimmed,
      role: newRole,
      branch: newBranch,
      pin: newPin.trim() || '1234',
    });
    setSelectedId(created.id);
    setPinRevealed(false);
    setNewName('');
    setNewPin('');
    setModalOpen(false);
  };

  const permissionItems: { key: keyof StaffPermissions; label: string }[] = [
    { key: 'refunds', label: 'Issue Refunds & Voids' },
    { key: 'discounts', label: 'Apply Custom Discounts' },
    { key: 'viewMargin', label: 'View Live Margin %' },
    { key: 'closeShift', label: 'Close Shift & Cash Drawer' },
  ];

  return (
    <main className="flex-1 flex flex-col p-6 gap-5 bg-light-surface">
      {/* Top Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Staff Management</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Manage cashier PINs, branch shifts, role permissions, and live sales
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Staff roles"
            className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant"
          >
            {(
              [
                { role: 'all', label: 'All Staff' },
                { role: 'Manager', label: 'Managers' },
                { role: 'Cashier', label: 'Cashiers' },
                { role: 'Specialist', label: 'Specialists' },
              ] as { role: RoleFilter; label: string }[]
            ).map((tab) => {
              const active = activeRole === tab.role;
              return (
                <button
                  key={tab.role}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveRole(tab.role)}
                  className={
                    active
                      ? 'px-3 py-1.5 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant transition-colors duration-[90ms] whitespace-nowrap'
                      : 'px-3 py-1.5 rounded-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-[90ms] whitespace-nowrap'
                  }
                >
                  <span className="font-body text-label-lg">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-[90ms] whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              person_add
            </span>
            <span className="font-body text-label-lg">Add Staff</span>
          </button>
        </div>
      </header>

      {/* 3 KPI Summary Cards */}
      <section aria-label="Staff overview" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">Active On Shift</span>
            <span className="font-body text-label-sm px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant">
              {stores.length} Branches
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {onShiftCount} / {staff.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {staff.length === 0
                ? 'No staff members added yet'
                : 'Clocked in across active terminals'}
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Top Performer Today
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {topPerformer ? `${topPerformer.tickets} tickets` : '0 tickets'}
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {formatINR(topPerformer?.sales ?? 0, 0)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {topPerformer
                ? `${topPerformer.name} · ${topPerformer.branch}`
                : 'No staff sales recorded yet'}
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Total Staff Sales
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {staff.length} {staff.length === 1 ? 'member' : 'members'}
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {formatINR(totalStaffSales, 0)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Live revenue attributed to operators
            </p>
          </div>
        </article>
      </section>

      {/* Main 2-Column Grid: Staff Table (8 cols) + Permissions & PIN Inspector (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left (8 cols): Staff Directory */}
        <article className="lg:col-span-8 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col overflow-hidden">
          <header className="px-5 py-3.5 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-light-on-surface">Team Directory</h2>
            <label className="relative flex items-center w-full sm:w-64">
              <span
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or branch..."
                className="w-full pl-9 pr-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
            </label>
          </header>

          {staff.length === 0 ? (
            <div className="p-12 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-12 h-12 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  group
                </span>
              </div>
              <div>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  No staff members added yet
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  Add cashiers, managers, or specialists to assign POS PINs and track shift sales.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  person_add
                </span>
                <span className="font-body text-label-lg">Add First Staff Member</span>
              </button>
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No matching staff members found.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-5 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        Staff Member
                      </span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Role</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Branch</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Status</span>
                    </th>
                    <th className="px-5 py-2.5 text-right">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        Today Sales
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredStaff.map((s) => {
                    const isSelected = s.id === selectedMember?.id;
                    const onShift = s.status === 'On Shift';
                    return (
                      <tr
                        key={s.id}
                        onClick={() => {
                          setSelectedId(s.id);
                          setPinRevealed(false);
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-light-surface-container-low'
                            : 'hover:bg-light-surface-container-low'
                        }`}
                      >
                        <td className="px-5 py-3">
                          <p className="font-body text-title-md text-light-on-surface">{s.name}</p>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant">#{s.id}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-body text-body-sm text-light-on-surface">{s.role}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-body text-body-sm text-light-on-surface-variant">
                            {s.branch}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-body text-label-sm px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                              onShift
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-surface-container text-light-on-surface-variant'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                            {formatINR(s.sales, 0)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>

        {/* Right (4 cols): Staff Inspector & Permissions */}
        {selectedMember ? (
          <article className="lg:col-span-4 p-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-4">
            <header className="flex items-start justify-between gap-3 border-b border-light-outline-variant pb-3">
              <div>
                <span className="font-mono text-mono-sm text-light-primary">#{selectedMember.id}</span>
                <h2 className="font-headline text-headline-md text-light-on-surface mt-0.5">
                  {selectedMember.name}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedMember.role} · {selectedMember.branch}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleStaffShiftStatus(selectedMember.id)}
                title="Click to toggle shift status"
                className={`font-body text-label-sm px-2.5 py-0.5 rounded-full whitespace-nowrap transition-opacity hover:opacity-85 ${
                  selectedMember.status === 'On Shift'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {selectedMember.status}
              </button>
            </header>

            {/* POS PIN Box */}
            <div className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Quick-Login POS PIN
                </span>
                <p className="font-mono text-mono-md text-light-on-surface mt-0.5 tabular-nums">
                  {pinRevealed ? selectedMember.pin : '••••'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPinRevealed((v) => !v)}
                  className="px-2.5 py-1.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container font-body text-label-sm"
                >
                  {pinRevealed ? 'Hide' : 'Reveal'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetStaffPin(selectedMember.id);
                    setPinRevealed(true);
                  }}
                  className="px-2.5 py-1.5 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-primary hover:bg-light-surface-container font-body text-label-sm"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Role Permissions */}
            <div className="flex flex-col gap-1">
              <span className="font-body text-label-sm text-light-on-surface-variant mb-1">
                Terminal Permissions
              </span>

              <div className="divide-y divide-light-outline-variant">
                {permissionItems.map((perm, idx) => {
                  const checked = selectedMember.permissions[perm.key];
                  return (
                    <div
                      key={perm.key}
                      className={`${idx === permissionItems.length - 1 ? 'pt-2.5' : 'py-2.5'} flex items-center justify-between gap-3`}
                    >
                      <span className="font-body text-body-sm text-light-on-surface">{perm.label}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={`Toggle ${perm.label}`}
                        onClick={() => toggleStaffPermission(selectedMember.id, perm.key)}
                        className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors ${
                          checked ? 'bg-light-primary justify-end' : 'bg-light-outline justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-light-on-primary" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t border-light-outline-variant flex justify-end">
              <button
                type="button"
                onClick={() => deleteStaffMember(selectedMember.id)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm text-light-error hover:bg-light-error-container/40 font-body text-label-sm transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  delete
                </span>
                <span>Remove Member</span>
              </button>
            </div>
          </article>
        ) : (
          <article className="lg:col-span-4 p-6 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col items-center justify-center text-center gap-2">
            <span className="material-symbols-outlined text-[24px] text-light-on-surface-variant" aria-hidden="true">
              badge
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">PIN &amp; Permissions</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Select or add a staff member to manage their 4-digit POS PIN and terminal access controls.
            </p>
          </article>
        )}
      </section>

      {/* Add Staff Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="staff-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveMember}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  Team Onboarding
                </span>
                <h2 id="staff-modal-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
                  Add Staff Member
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setModalOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">Full Name</span>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Aarav Desai"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">Role</span>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as StaffRole)}
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  >
                    <option value="Cashier">Cashier</option>
                    <option value="Manager">Manager</option>
                    <option value="Specialist">Specialist</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">4-Digit PIN</span>
                  <input
                    type="text"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="4821"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Assigned Branch
                </span>
                <select
                  value={newBranch}
                  onChange={(e) => setNewBranch(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                >
                  {stores.map((st) => (
                    <option key={st.id} value={st.name}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-body text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg"
              >
                Save Member
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
