// Plays the 30-second song previews on a product page, one at a time.
class PreviewPlayer
{
    track = null;

    async toggle(track)
    {
        const audio = document.getElementById('preview-audio');

        if (track === this.track && !audio.paused)
        {
            audio.pause();
            return;
        }

        // A different song starts from the beginning. The same one carries on from where it paused.
        if (track !== this.track)
        {
            this.track = track;
            audio.src = track.dataset.preview;
        }

        try
        {
            await audio.play();
        }
        catch (error)
        {
            // Choosing another song or leaving the page interrupts this one, which is not a problem.
            if (error.name === 'AbortError') return;

            console.log(error);
            this.track = null;
            this.update();
            templateBuilder.append('error', { error: 'Could not play this preview.' }, 'errors');
        }
    }

    // Runs whenever the sound starts, moves along or stops. Leaving the page removes the
    // audio element, so the browser stops the sound by itself.
    update()
    {
        const audio = document.getElementById('preview-audio');
        if (!audio) return;

        const isPlaying = Boolean(this.track) && !audio.paused && !audio.ended;
        document.querySelector('.detail-cover').classList.toggle('is-playing', isPlaying);

        for (const track of document.querySelectorAll('.track'))
        {
            const isCurrent = track === this.track;
            const action = isCurrent && isPlaying ? 'Pause' : 'Play';
            const progress = isCurrent && !audio.ended && audio.duration ? audio.currentTime / audio.duration : 0;

            track.classList.toggle('playing', isCurrent && isPlaying);
            track.setAttribute('aria-label', `${action} a preview of ${track.dataset.title}`);
            track.querySelector('.track-progress').style.width = `${progress * 100}%`;
        }
    }
}

const previewPlayer = new PreviewPlayer();
