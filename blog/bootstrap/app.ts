import { Application } from 'mimar'
import { AppServiceProvider } from 'app/providers/app-service-provider'
import api from 'app/routes/api'
import web from 'app/routes/web'

export const app = Application.configure({ basePath: `${import.meta.dirname}/..` })
    .withRouting((routing) => {
        routing.web(web).api(api).health('/up')
    })
    .withProviders([AppServiceProvider])
    .create()
