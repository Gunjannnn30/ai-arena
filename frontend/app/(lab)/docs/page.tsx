import { BookOpen, Code2, ExternalLink, FileText, Shield } from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";

const DOC_GROUPS = [
  {
    icon: Code2,
    title: "Algorithm Specifications",
    badge: "docs/",
    items: [
      {
        name: "Connect Four Search (Minimax & Alpha-Beta)",
        desc: "Center-first move ordering, window heuristic scoring (+1000 four-in-a-row, +25 three-open, -45 opponent threat), exact node/cutoff counting.",
      },
      {
        name: "GridWorld Planners (BFS & A*)",
        desc: "BFS guarantees shortest unweighted hop count; A* adds Manhattan heuristic and optional hazard penalty edge costs.",
      },
      {
        name: "Tabular Q-Learning",
        desc: "Model-free off-policy TD control: Q(s,a) ← Q(s,a) + α [r + γ max Q(s',a') − Q(s,a)] with epsilon-greedy exploration and held-out evaluation.",
      },
    ],
  },
  {
    icon: FileText,
    title: "Product Management Artifacts",
    badge: "product/",
    items: [
      { name: "PRD.md", desc: "Problem statement, personas, JTBD, functional requirements, acceptance criteria, and MVP boundaries." },
      { name: "competitor-analysis.md", desc: "Comparison against OpenSpiel, Gymnasium, and Stable Baselines3 with research date." },
      { name: "prioritization.md & roadmap.md", desc: "RICE-scored feature backlog with clearly labeled assumption estimates." },
      { name: "experiment-plan.md & case-study.md", desc: "Usability A/B experiment design and honest engineering tradeoffs." },
    ],
  },
  {
    icon: Shield,
    title: "Security & Architecture",
    badge: "SECURITY.md",
    items: [
      { name: "Session Isolation & CSRF", desc: "Anonymous HTTP-only session cookie with hashed tokens, double-submit CSRF header check, and automatic expiry cleanup." },
      { name: "Bounded Compute", desc: "Capped search depth (≤6), max benchmark matches (≤500), concurrent job limit (2), and request body limits (256 KB)." },
      { name: "Zero Arbitrary Execution", desc: "No user-submitted Python/JS runs on the server. Optional LLM adapter defaults to disabled." },
    ],
  },
];

export default function DocsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Documentation Hub</h2>
          <p className="mt-1 text-sm text-text-secondary">
            Technical architecture, evaluation methodology, security controls, and product management docs.
          </p>
        </div>
        <a
          href="https://github.com/Gunjannnn30/ai-arena"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-text-secondary hover:text-text-primary"
        >
          <BookOpen className="h-3.5 w-3.5" /> Read Full Docs on GitHub <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {DOC_GROUPS.map((group) => {
          const Icon = group.icon;
          return (
            <Card key={group.title} className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-accent-secondary" />
                  <h3 className="font-display text-base font-semibold">{group.title}</h3>
                </div>
                <Badge tone="cyan">{group.badge}</Badge>
              </div>
              <div className="space-y-3">
                {group.items.map((item) => (
                  <div key={item.name} className="rounded-lg border border-border bg-bg-secondary p-3">
                    <div className="text-xs font-semibold text-text-primary">{item.name}</div>
                    <p className="mt-1 text-xs leading-relaxed text-text-secondary">{item.desc}</p>
                  </div>
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
