package io.taskmigo.web.request;

import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.SequenceInputStream;
import org.jspecify.annotations.Nullable;

/// Lets Access Control read a body that the controller then reads from the start. Without that need it costs nothing.
final class RepeatableBodyRequest extends HttpServletRequestWrapper {

    /// Far more than any list that a condition reads, and little enough to hold for a caller who has no access.
    static final int LIMIT = 1024 * 1024;

    private byte @Nullable [] start;

    RepeatableBodyRequest(HttpServletRequest request) {
        super(request);
    }

    /// Returns the whole body.
    ///
    /// @throws IOException when it cannot be read or is longer than {@link #LIMIT}
    byte[] body() throws IOException {
        if (this.start == null) {
            this.start = super.getInputStream().readNBytes(LIMIT + 1);
        }
        if (this.start.length > LIMIT) {
            throw new IOException("The request body is too long for a condition");
        }
        return this.start;
    }

    @Override
    public ServletInputStream getInputStream() throws IOException {
        ServletInputStream rest = super.getInputStream();
        return this.start == null
            ? rest
            : new Replay(new SequenceInputStream(new ByteArrayInputStream(this.start), rest));
    }

    /// Reads what was already read, followed by what was not.
    private static final class Replay extends ServletInputStream {

        private final InputStream content;
        private boolean finished;

        private Replay(InputStream content) {
            this.content = content;
        }

        @Override
        public int read() throws IOException {
            int next = this.content.read();
            this.finished = next < 0;
            return next;
        }

        @Override
        public int read(byte[] target, int offset, int length) throws IOException {
            int count = this.content.read(target, offset, length);
            this.finished = count < 0;
            return count;
        }

        @Override
        public boolean isFinished() {
            return this.finished;
        }

        @Override
        public boolean isReady() {
            return true;
        }

        @Override
        public void setReadListener(ReadListener listener) {
            throw new UnsupportedOperationException("The body is read synchronously");
        }
    }
}
