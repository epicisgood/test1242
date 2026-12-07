# Reading quiz frontend

This is a static HTML, CSS, and JavaScript frontend. The answer API is hosted separately at `https://sat.pizzahost.net/personal/answer`; no API key is needed in this project.

## Run locally

Serve this folder with any static file server, or publish it to a static web host. For example, with Python:

```powershell
py -m http.server 8000
```

Then open http://127.0.0.1:8000.

The answer service must allow browser requests from the frontend's origin using CORS. Submitting the pasted question sends a JSON body in the form `{ "text": "..." }`; the frontend displays the service's `{ "answer": "..." }` response.
