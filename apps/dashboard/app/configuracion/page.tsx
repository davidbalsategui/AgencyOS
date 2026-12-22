import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { savePrefsAction } from "@/lib/server/actions";
import { getPrefs } from "@/lib/server/prefs";

export const metadata: Metadata = { title: "Configuración" };

export default async function Settings() {
  const prefs = await getPrefs();
  return (
    <>
      <PageHeader title="Configuración" description="Se guarda en este navegador." />
      <ActionForm action={savePrefsAction} className="card max-w-xl space-y-4 p-5">
        <div>
          <label className="label" htmlFor="theme">Tema</label>
          <select className="input" id="theme" name="theme" defaultValue={prefs.theme} key={prefs.theme}>
            <option value="dark">Oscuro</option>
            <option value="light">Claro</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="defaultMode">Modo de producción predeterminado</label>
          <select className="input" id="defaultMode" name="defaultMode" defaultValue={prefs.defaultMode} key={prefs.defaultMode}>
            <option value="eco">ECO</option>
            <option value="standard">Estándar</option>
            <option value="premium">Premium (pedirá confirmación en cada proyecto)</option>
          </select>
        </div>
        <label className="check"><input type="checkbox" name="animations" defaultChecked={prefs.animations} />Animaciones activadas</label>
        <label className="check"><input type="checkbox" name="reducedMotion" defaultChecked={prefs.reducedMotion} />Movimiento reducido (además de la preferencia del sistema)</label>
        <label className="check"><input type="checkbox" name="officeLabels" defaultChecked={prefs.officeLabels} />Mostrar nombres en la oficina</label>
        <button className="btn btn-primary">Guardar preferencias</button>
      </ActionForm>
    </>
  );
}
