// The run's Vitest `globalSetup`: gives the run its template folder and migrates the suite's module set into it once,
// in the main process, before any worker starts, so no test hook migrates it (issue #332, SOFTURE/AI#1756).
import { createTemplateSetup } from "@softure-ai/db/testing";
import config from "../../softure.config.ts";

export default createTemplateSetup(config.modules);
