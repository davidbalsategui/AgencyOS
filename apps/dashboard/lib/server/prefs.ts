import { cookies } from "next/headers";
import { parsePrefs, PREFS_COOKIE } from "../prefs.ts";

export const getPrefs = async () => parsePrefs((await cookies()).get(PREFS_COOKIE)?.value);
