import React, { useEffect, useState } from 'react';
import { api } from './api.js';

export function useResource(path) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ path: null, value: null, error: '' });
  useEffect(() => {
    const controller = new AbortController();
    api(path, { signal: controller.signal }).then(value => setState({ path, value, error: '' }))
      .catch(error => { if (!controller.signal.aborted) setState({ path, value: null, error: error.message }); });
    return () => controller.abort();
  }, [path, version]);
  return { ...(state.path === path ? state : { value: null, error: '' }), reload: () => setVersion(value => value + 1) };
}

export function Feedback({ error, children }) {
  return <p className={error ? 'error' : 'feedback'} role={error ? 'alert' : 'status'}>{error || children}</p>;
}

export function Frame({ title, children }) {
  return <section className="shell interior"><h1>{title}</h1>{children}</section>;
}

