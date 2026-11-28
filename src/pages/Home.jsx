import { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Users, X, CheckCircle2, Sparkles } from "lucide-react";
import { addMember, removeMember, setGroupName } from "../redux/splitSlice";

export default function Home() {
  const dispatch = useDispatch();
  const fullState = useSelector((state) => state);
  const { groupName, members } = fullState.split;

  const [memberInput, setMemberInput] = useState("");
  const [error, setError] = useState("");
  const [readyMessage, setReadyMessage] = useState("");
  const memberInputRef = useRef(null);

  const canStart = groupName.trim().length > 0 && members.length >= 2;

  const handleGroupNameChange = (e) => {
    dispatch(setGroupName(e.target.value));
    if (readyMessage) setReadyMessage("");
  };

  const handleMemberInputChange = (e) => {
    setMemberInput(e.target.value);
    if (error) setError("");
  };

  const handleAddMember = (e) => {
    e.preventDefault();
    const trimmed = memberInput.trim();
    if (!trimmed) {
      memberInputRef.current?.focus();
      return;
    }

    const isDuplicate = members.some(
      (member) => member.toLowerCase() === trimmed.toLowerCase()
    );
    if (isDuplicate) {
      setError(`"${trimmed}" is already in the group.`);
      memberInputRef.current?.focus();
      return;
    }

    dispatch(addMember(trimmed));
    setMemberInput("");
    setError("");
    if (readyMessage) setReadyMessage("");
    memberInputRef.current?.focus();
  };

  const handleStartSplitting = () => {
    if (!canStart) return;
    console.log(fullState);
    setReadyMessage("Day 1 complete: ready for Day 2 (expenses)");
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <header className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            SplitBill
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Create a group and add friends to start splitting expenses.
          </p>
        </header>

        <main className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="space-y-5">
            <div>
              <label
                htmlFor="group-name"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Group name
              </label>
              <input
                id="group-name"
                type="text"
                value={groupName}
                onChange={handleGroupNameChange}
                placeholder="e.g. Goa Trip, Flat 402"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="member-name"
                  className="block text-sm font-medium text-slate-700"
                >
                  Members
                </label>
                <span className="text-xs font-medium text-slate-500">
                  {members.length < 2
                    ? "Add at least 2 members"
                    : `${members.length} members added`}
                </span>
              </div>

              <form onSubmit={handleAddMember} className="flex gap-2">
                <input
                  ref={memberInputRef}
                  id="member-name"
                  type="text"
                  value={memberInput}
                  onChange={handleMemberInputChange}
                  placeholder="Enter a friend's name"
                  aria-invalid={Boolean(error)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="submit"
                  className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 active:bg-indigo-800"
                >
                  Add
                </button>
              </form>

              {error && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                  {error}
                </p>
              )}

              {members.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="Group members">
                  {members.map((member) => (
                    <li
                      key={member}
                      className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 py-1 pl-3 pr-1.5 text-sm font-medium text-indigo-800"
                    >
                      <span>{member}</span>
                      <button
                        type="button"
                        onClick={() => {
                          dispatch(removeMember(member));
                          if (readyMessage) setReadyMessage("");
                        }}
                        aria-label={`Remove ${member}`}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-indigo-500 transition hover:bg-indigo-200/70 hover:text-indigo-900"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-2">
              <button
                type="button"
                disabled={!canStart}
                onClick={handleStartSplitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                <span>Start Splitting →</span>
              </button>

              {readyMessage && (
                <div
                  role="status"
                  className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>{readyMessage}</span>
                </div>
              )}
            </div>
          </div>
        </main>

        <footer className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-400">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Day 1 of 3 · Group Setup</span>
        </footer>
      </div>
    </div>
  );
}
