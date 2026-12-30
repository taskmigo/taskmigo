import { createContext, use } from "react";

/** The Project of the pages that show this context. */
export const ProjectPlaceContext = createContext({ organizationId: "", projectId: "", readOnly: false });

export function useProjectPlace() {
  return use(ProjectPlaceContext);
}
