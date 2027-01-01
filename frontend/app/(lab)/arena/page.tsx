import Link from "next/link";
import { ArrowRight, FlaskConical, Gamepad2, Grid3X3 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

export default function ArenaPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Game Arena</h2>
        <p className="mt-1 text-sm text-text-secondary">
          Select an environment to play against AI, pit agents head-to-head, or inspect decision telemetry.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Badge tone="accent">2-Player Adversarial</Badge>
            <Gamepad2 className="h-6 w-6 text-accent-secondary" />
          </div>
          <div>
            <h3 className="font-display text-xl font-semibold">Connect Four</h3>
            <p className="mt-1.5 text-sm text-text-secondary">
              6×7 gravity board with horizontal, vertical, and diagonal win detection. Modes: Human vs AI, AI vs
              AI, Human vs Human local pass-and-play. Optional 3D perforated studio board and accessible 2D grid.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge>Seeded Random</Badge>
            <Badge>Heuristic</Badge>
            <Badge>Minimax</Badge>
            <Badge>Alpha-Beta</Badge>
            <Badge>Optional LLM</Badge>
          </div>
          <Link href="/connect-four" className="inline-block">
            <Button>
              Enter Connect Four <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <Badge tone="success">Pathfinding & RL</Badge>
            <Grid3X3 className="h-6 w-6 text-success" />
          </div>
          <div>
            <h3 className="font-display text-xl font-semibold">GridWorld</h3>
            <p className="mt-1.5 text-sm text-text-secondary">
              5×5, 8×8, and 12×12 navigation maps with obstacles, bonus rewards, and hazards. Switch between 2D
              editor and Isometric 3D view. Compare planners vs. offline-trained tabular Q-learning.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge>Random Walker</Badge>
            <Badge>BFS Planner</Badge>
            <Badge>A* (Manhattan)</Badge>
            <Badge>Tabular Q-Learning</Badge>
          </div>
          <Link href="/gridworld" className="inline-block">
            <Button>
              Enter GridWorld <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>
      </div>

      <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="font-display text-base font-semibold">Want statistical head-to-head evidence?</div>
          <p className="mt-0.5 text-xs text-text-secondary">
            Launch bounded, position-alternated batches with Wilson confidence intervals in Benchmark Lab.
          </p>
        </div>
        <Link href="/benchmarks">
          <Button variant="secondary" size="sm">
            <FlaskConical className="h-4 w-4" /> Open Benchmark Lab
          </Button>
        </Link>
      </Card>
    </div>
  );
}
