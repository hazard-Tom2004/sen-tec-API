import { Router } from 'express';
import { listChildRoutines, todayRoutines, listRoutineTemplates, createRoutine, copyRoutineTemplate, getRoutine, updateRoutine, replaceRoutineSteps, deleteRoutine } from './routines.controller';

export const childRoutinesRouter = Router({ mergeParams: true });
childRoutinesRouter.get('/', listChildRoutines);
childRoutinesRouter.get('/today', todayRoutines);
childRoutinesRouter.get('/templates', listRoutineTemplates);
childRoutinesRouter.post('/from-template/:templateId', copyRoutineTemplate);
childRoutinesRouter.post('/', createRoutine);
childRoutinesRouter.get('/:routineId', getRoutine);
childRoutinesRouter.patch('/:routineId', updateRoutine);
childRoutinesRouter.put('/:routineId/steps', replaceRoutineSteps);
childRoutinesRouter.delete('/:routineId', deleteRoutine);
