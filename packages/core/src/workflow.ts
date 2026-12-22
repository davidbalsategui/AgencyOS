import { all, type Context, one } from "./context.ts";
import { transaction } from "./db.ts";
import { deliverableProblem } from "./deliverables.ts";
import { applyUpdate, assertOpen, getProject } from "./projects.ts";
import { deliveryBlocker, insertTask, listTasks, missingDependencies, transition } from "./tasks.ts";
import { AgencyError, oneOf, type ProjectMode, type Stage, STAGES, type Task } from "./types.ts";

interface StageSpec {
  agent: string;
  title: string;
  objective: string;
  needs: Stage[];
  inputs: string[];
  outputs: string[];
  criteria: string[];
  premium?: string[];
}

export const WORKFLOW: Record<Stage, StageSpec> = {
  brief: {
    agent: "atlas", title: "Brief", needs: [], inputs: [], outputs: ["brief.md"],
    objective: "Recoger hechos del negocio, conversión principal y datos pendientes.",
    criteria: ["Solo hechos aportados por el cliente; vacíos marcados como pendientes."],
  },
  strategy: {
    agent: "nova", title: "Estrategia", needs: ["brief"], inputs: ["brief.md"], outputs: ["strategy.md"],
    objective: "Definir cliente objetivo, oferta, diferenciación y conversión principal.",
    criteria: ["Cada decisión se apoya en el brief."],
    premium: ["Incluye objeciones, alternativas del cliente y mensajes por segmento."],
  },
  design: {
    agent: "luna", title: "Diseño", needs: ["strategy"], inputs: ["brief.md", "strategy.md"], outputs: ["design.md"],
    objective: "Fijar dirección artística, tokens, componentes y comportamiento móvil.",
    criteria: ["Contraste comprobado; recursos con derechos comerciales."],
    premium: ["Documenta estados, variantes de componentes y revisión visual en móvil y escritorio."],
  },
  copy: {
    agent: "leo", title: "Copywriting", needs: ["strategy", "design"], inputs: ["brief.md", "strategy.md", "design.md"], outputs: ["copy.md"],
    objective: "Redactar titulares, secciones, CTA y microcopy.",
    criteria: ["Sin testimonios, cifras ni acreditaciones inventadas."],
  },
  frontend: {
    agent: "axel", title: "Frontend", needs: ["design", "copy", "seo"],
    inputs: ["brief.md", "design.md", "copy.md", "seo.md"], outputs: ["website/"],
    objective: "Implementar la web accesible y adaptable.",
    criteria: ["Funciona en móvil y escritorio; usa los textos aprobados."],
  },
  backend: {
    agent: "kai", title: "Backend", needs: ["frontend"], inputs: ["brief.md", "copy.md", "website/"], outputs: ["website/"],
    objective: "Implementar formularios, integraciones o persistencia necesarios.",
    criteria: ["Validación en servidor, antiabuso y privacidad; sin credenciales en el código."],
  },
  seo: {
    agent: "sage", title: "SEO y conversión", needs: ["copy"],
    inputs: ["brief.md", "strategy.md", "copy.md"], outputs: ["seo.md"],
    objective: "Definir metadatos, datos estructurados, indexación y conversión que aplicará el frontend.",
    criteria: ["Sin promesas de posicionamiento ni métricas inventadas."],
  },
  review: {
    agent: "orion", title: "Revisión independiente", needs: ["frontend", "backend", "seo"],
    inputs: ["brief.md", "website/", "seo.md"], outputs: ["review.md"],
    objective: "Revisar la web de forma independiente y emitir veredicto.",
    criteria: ["Informe con fallos reproducibles y un veredicto.", "Si existe seo.md, sus recomendaciones están aplicadas o justificadas."],
    premium: ["Incluye accesibilidad, rendimiento y seguridad con evidencia."],
  },
  delivery: {
    agent: "atlas", title: "Entrega", needs: ["review"],
    inputs: ["brief.md", "website/", "review.md"], outputs: ["delivery.md"],
    objective: "Preparar la entrega, con licencias y pendientes, para aprobación del propietario.",
    criteria: ["Queda pendiente de aprobación del CEO; no se publica nada."],
  },
};

const DEFAULT_STAGES: Record<ProjectMode, Stage[]> = {
  eco: ["brief", "copy", "frontend", "review", "delivery"],
  standard: ["brief", "strategy", "design", "copy", "seo", "frontend", "review", "delivery"],
  premium: ["brief", "strategy", "design", "copy", "seo", "frontend", "review", "delivery"],
};

const MODE_NOTE: Record<ProjectMode, string> = {
  eco: " Modo ECO: reutiliza plantillas, cambios puntuales, sin investigación innecesaria.",
  standard: "",
  premium: " Modo PREMIUM: mayor profundidad; no autoriza servicios de pago.",
};

export interface PlanOptions {
  /** Etapas añadidas a las del modo (p. ej. backend). */
  include?: string[];
  skip?: string[];
  /** Solicitud expresa, obligatoria en proyectos premium. */
  premium?: boolean;
}

export function stagesFor(mode: ProjectMode, options: PlanOptions = {}): Stage[] {
  const parse = (list: string[] = []) => list.map((s) => oneOf(s, STAGES, "Etapa"));
  const include = parse(options.include);
  const skip = parse(options.skip);
  const mandatory = skip.find((s) => s === "review" || s === "delivery");
  if (mandatory) {
    throw new AgencyError(`La etapa "${mandatory}" no se puede omitir: la revisión y la entrega son obligatorias`);
  }
  const clash = include.find((s) => skip.includes(s));
  if (clash) throw new AgencyError(`La etapa "${clash}" no puede incluirse y omitirse a la vez`);
  return STAGES.filter((s) => (DEFAULT_STAGES[mode].includes(s) || include.includes(s)) && !skip.includes(s));
}

/** Dependencias directas entre las etapas elegidas: salta las omitidas y quita las redundantes. */
export function stageDependencies(stages: Stage[]): Map<Stage, Stage[]> {
  const expand = (stage: Stage): Stage[] => (stages.includes(stage) ? [stage] : WORKFLOW[stage].needs.flatMap(expand));
  const direct = new Map(stages.map((s) => [s, [...new Set(WORKFLOW[s].needs.flatMap(expand))]]));
  const reaches = (from: Stage, to: Stage): boolean =>
    direct.get(from)!.some((next) => next === to || reaches(next, to));
  return new Map([...direct].map(([stage, deps]) =>
    [stage, deps.filter((d) => !deps.some((other) => other !== d && reaches(other, d)))]));
}

/** Crea las tareas del flujo, asignadas pero sin iniciar. Una sola vez por proyecto. */
export function planWorkflow(ctx: Context, projectId: string, options: PlanOptions = {}): Task[] {
  return transaction(ctx.db, () => {
    const project = assertOpen(ctx, projectId);
    if (project.mode === "premium" && !options.premium) {
      throw new AgencyError("El modo premium requiere solicitud expresa (--premium)");
    }
    if (project.mode !== "premium" && options.premium) {
      throw new AgencyError(`El proyecto está en modo ${project.mode}: cámbialo a premium antes`);
    }
    if (one(ctx, "SELECT 1 FROM tasks WHERE project_id = ? AND stage IS NOT NULL", project.id)) {
      throw new AgencyError(`El proyecto "${project.id}" ya tiene un flujo planificado`);
    }
    const stages = stagesFor(project.mode, options);
    const dependencies = stageDependencies(stages);
    const produced = new Set(stages.flatMap((s) => WORKFLOW[s].outputs));
    const ids = new Map<Stage, string>();
    const tasks = stages.map((stage) => {
      const spec = WORKFLOW[stage];
      const task = insertTask(ctx, {
        projectId: project.id,
        stage,
        title: spec.title,
        description: spec.objective + MODE_NOTE[project.mode],
        agentId: spec.agent,
        dependsOn: dependencies.get(stage)!.map((d) => ids.get(d)!),
        // Un archivo de una etapa omitida solo se entrega si ya existe.
        inputFiles: spec.inputs.filter((p) =>
          produced.has(p) || !deliverableProblem(ctx.root, project.id, p, "eco")),
        outputFiles: spec.outputs,
        acceptanceCriteria: [...spec.criteria, ...(project.mode === "premium" ? spec.premium ?? [] : [])],
      });
      ids.set(stage, task.id);
      return task;
    });
    if (project.status === "draft") applyUpdate(ctx, project, { ...project, status: "planning" });
    return tasks;
  });
}

export interface WorkflowStatus {
  projectId: string;
  tasks: (Task & { ready: boolean })[];
  correctionCycles: number;
  awaitingOwnerApproval: boolean;
  deliveryBlocker: string | null;
}

export function workflowStatus(ctx: Context, projectId: string): WorkflowStatus {
  const { id, mode } = getProject(ctx, projectId);
  const rank = (t: Task) => (t.stage === "correction" ? STAGES.indexOf("delivery") - 0.5 : STAGES.indexOf(t.stage!));
  const tasks = listTasks(ctx, { projectId: id }).filter((t) => t.stage).sort((a, b) => rank(a) - rank(b))
    .map((t) => ({
      ...t,
      ready: (t.status === "assigned" || t.status === "pending") && !missingDependencies(ctx, t.id).length &&
        t.inputFiles.every((p) => !deliverableProblem(ctx.root, id, p, mode)) &&
        (t.stage !== "delivery" || !deliveryBlocker(ctx, id)),
    }));
  const [{ cycles }] = all<{ cycles: number }>(ctx,
    "SELECT COALESCE(MAX(cycle), 0) AS cycles FROM corrections WHERE project_id = ?", id);
  return {
    projectId: id,
    tasks,
    correctionCycles: cycles,
    awaitingOwnerApproval: tasks.some((t) => t.stage === "delivery" && t.status === "reviewing"),
    deliveryBlocker: deliveryBlocker(ctx, id),
  };
}

/** Registra la aprobación del propietario. No publica ni despliega nada. */
export function approveDelivery(ctx: Context, projectId: string): Task {
  return transaction(ctx.db, () => {
    const { id } = assertOpen(ctx, projectId);
    const delivery = listTasks(ctx, { projectId: id, status: "reviewing" }).find((t) => t.stage === "delivery");
    if (!delivery) throw new AgencyError("No hay ninguna entrega pendiente de aprobación");
    return transition(ctx, delivery.id, "completed", { ownerApproval: true, note: "aprobada por el propietario" });
  });
}
