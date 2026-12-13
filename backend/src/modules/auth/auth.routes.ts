import { Router } from 'express';
import { validate } from '../../middleware/validate';
import { authenticate } from '../../middleware/authenticate';
import * as authController from './auth.controller';
import { loginSchema, registerSchema } from './auth.schemas';

const authRouter = Router();

authRouter.post('/auth/register', validate({ body: registerSchema }), authController.register);
authRouter.post('/auth/login', validate({ body: loginSchema }), authController.login);
authRouter.get('/auth/me', authenticate, authController.getCurrentUser);
authRouter.post('/auth/logout', authController.logout);

export default authRouter;
