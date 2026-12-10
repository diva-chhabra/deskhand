
"use client";

import { useActionState, useState } from "react";
import { postTask } from "../../actions";
import { FIELDS, catalogItem, field as findField } from "@/lib/catalog";
import { Chip } from "@/components/chip";
import { ErrorNote, StackPicker } from "@/components/ui";

type TaskSuggestion = {
  title: string;
  category: string;
  taskType: string;
  skills: string[];
  description: string;
  acceptance: string;
  explanation: string;
};

export function PostTaskForm({
  defaultField,
  defaultTask,
}: {
  defaultField: string;
  defaultTask?: string;
}) {
  const [state, action, pending] = useActionState(postTask, undefined);

  const start = catalogItem(defaultTask ?? "");
  const [fieldKey, setFieldKey] = useState(
    start?.field ?? findField(defaultField)?.key ?? "dev"
  );

  const cat = findField(fieldKey)!;

  const [taskKey, setTaskKey] = useState(
    start?.key ?? cat.tasks[0].key
  );

  const item =
    cat.tasks.find((t) => t.key === taskKey) ?? cat.tasks[0];

  const [hours, setHours] = useState(String(item.hours));

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [acceptance, setAcceptance] = useState("");

  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [skillsVersion, setSkillsVersion] = useState(0);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [suggestion, setSuggestion] = useState<TaskSuggestion | null>(null);

  function chooseField(k: string) {
    const next = findField(k)!;

    setFieldKey(k);
    setTaskKey(next.tasks[0].key);
    setHours(String(next.tasks[0].hours));
    setSelectedSkills([]);
    setSkillsVersion((v) => v + 1);
    setSuggestion(null);
  }

  async function askAI() {
    setAiLoading(true);
    setAiError("");
    setSuggestion(null);

    try {
      const response = await fetch("/api/ai/task-assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          category: fieldKey,
          description,
          acceptance,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error ?? "The AI assistant could not help.");
      }

      setSuggestion(data.suggestion);
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setAiLoading(false);
    }
  }

  function applySuggestion() {
    if (!suggestion) return;

    const nextField = findField(suggestion.category);
    if (!nextField) return;

    const nextTask = nextField.tasks.find(
      (task) => task.key === suggestion.taskType
    );

    if (!nextTask) return;

    setFieldKey(nextField.key);
    setTaskKey(nextTask.key);
    setHours(String(nextTask.hours));

    setTitle(suggestion.title);
    setDescription(suggestion.description);
    setAcceptance(suggestion.acceptance);

    setSelectedSkills(suggestion.skills);
    setSkillsVersion((v) => v + 1);

    setSuggestion(null);
  }

  return (
    <form action={action} className="space-y-6">
      <div className="card space-y-5 p-6">
        <fieldset>
          <legend className="label">Category</legend>
          <div className="flex flex-wrap gap-2">
            {FIELDS.map((f) => (
              <Chip
                key={f.key}
                label={f.name}
                selected={f.key === fieldKey}
                onClick={() => chooseField(f.key)}
              />
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="category" className="label">
            Task type
          </label>
          <select
            id="category"
            name="category"
            className="input"
            value={item.key}
            onChange={(e) => {
              const nextTask = cat.tasks.find(
                (t) => t.key === e.target.value
              );
              setTaskKey(e.target.value);
              setHours(String(nextTask?.hours ?? 2));
            }}
          >
            {cat.tasks.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name} ({t.effort})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="title" className="label">
            Title
          </label>
          <input
            id="title"
            name="title"
            className="input"
            placeholder={`e.g. ${item.example}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div>
          <span className="label">Skills needed</span>
          <StackPicker
            key={`${fieldKey}-${skillsVersion}`}
            options={cat.skills}
            selected={selectedSkills}
          />
        </div>

        <div>
          <label htmlFor="description" className="label">
            What do you need?
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            className="input"
            placeholder="Background, what you've tried, any files or links they'll need."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        <div>
          <label htmlFor="acceptance" className="label">
            Done when…
          </label>
          <textarea
            id="acceptance"
            name="acceptance"
            rows={3}
            className="input"
            placeholder="e.g. The VAT return is filed and I have the confirmation."
            value={acceptance}
            onChange={(e) => setAcceptance(e.target.value)}
            required
          />
        </div>

        <div className="rounded-xl border border-line bg-[#f8faf9] p-4 space-y-3">
          <div>
            <h3 className="font-semibold">Deskhand AI Task Assistant</h3>
            <p className="text-sm text-muted">
              Get help writing a clearer task description and choosing
              relevant skills.
            </p>
          </div>

          <button
            type="button"
            className="btn-secondary h-10 w-full"
            onClick={askAI}
            disabled={aiLoading || !description.trim()}
          >
            {aiLoading ? "Improving your task…" : "Improve my task with AI"}
          </button>

          {aiError && (
            <p role="alert" className="text-sm text-red-700">
              {aiError}
            </p>
          )}

          {suggestion && (
            <div className="rounded-lg border border-line bg-white p-4 space-y-3">
              <h4 className="font-semibold">AI suggestions</h4>

              <p className="text-sm">
                <strong>Title:</strong> {suggestion.title}
              </p>

              <p className="text-sm">
                <strong>Category:</strong>{" "}
                {findField(suggestion.category)?.name}
              </p>

              <p className="text-sm">
                <strong>Task type:</strong>{" "}
                {findField(suggestion.category)?.tasks.find(
                  (t) => t.key === suggestion.taskType
                )?.name}
              </p>

              <p className="text-sm">
                <strong>Skills:</strong>{" "}
                {suggestion.skills.join(", ") || "None suggested"}
              </p>

              <div className="text-sm">
                <strong>Improved description:</strong>
                <p className="mt-1 whitespace-pre-wrap">
                  {suggestion.description}
                </p>
              </div>

              <div className="text-sm">
                <strong>Completion criteria:</strong>
                <p className="mt-1 whitespace-pre-wrap">
                  {suggestion.acceptance}
                </p>
              </div>

              <p className="text-xs text-muted">
                {suggestion.explanation}
              </p>

              <button
                type="button"
                className="btn-primary h-10 w-full"
                onClick={applySuggestion}
              >
                Apply suggestions
              </button>

              <button
                type="button"
                className="btn-secondary h-10 w-full"
                onClick={() => setSuggestion(null)}
              >
                Keep my original task
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="estimatedHours" className="label">
              Estimated hours
            </label>
            <input
              id="estimatedHours"
              name="estimatedHours"
              type="number"
              min={1}
              max={40}
              className="input"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              required
            />
            <p className="mt-1.5 text-xs text-muted">
              Typical: {item.effort}
            </p>
          </div>

          <div>
            <label htmlFor="budget" className="label">
              Budget (optional, USD)
            </label>
            <input
              id="budget"
              name="budget"
              type="number"
              min={20}
              step={10}
              className="input"
              placeholder="No limit"
            />
          </div>

          <div>
            <label htmlFor="dueDays" className="label">
              Needed within
            </label>
            <select
              id="dueDays"
              name="dueDays"
              className="input"
              defaultValue="2"
            >
              <option value="1">24 hours</option>
              <option value="2">2 days</option>
              <option value="3">3 days</option>
              <option value="7">1 week</option>
            </select>
          </div>
        </div>
      </div>

      <p className="text-sm text-muted">
        Next, you'll see the {cat.pro.toLowerCase()} we recommend and everyone
        else who can do it, with hourly rates and reviews. You choose.
        Nothing is charged until you hire someone.
      </p>

      <ErrorNote error={state?.error} />

      <button
        className="btn-primary h-12 w-full"
        disabled={pending}
      >
        {pending ? "Finding professionals…" : "See who can do this"}
      </button>
    </form>
  );
}
