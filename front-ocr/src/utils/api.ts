// Instancia única de Axios. Sin interceptores de sesión ni cookies: la app no tiene login (DV-02).
import axios from 'axios'
import { config } from './config'

export const api = axios.create({
  baseURL: config.apiUrl,
  timeout: 15_000,
})
