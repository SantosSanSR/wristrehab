<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep each servo's minimum, center, and maximum together in the shared range definition; flexion-extension has an asymmetric center, so midpoint calculations misrepresent its neutral position.
- Estimate demo-session time from each servo's remaining angular travel and selected demo speed; the first leg starts at the configured center, while real-device timing remains authoritative from its status response.
