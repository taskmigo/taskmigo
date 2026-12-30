package io.taskmigo.web.security.objectauthorization;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

@Tag("requirement:AUTHORIZATION-BR-0012")
@Tag("feature/access")
class ApiAddressUnitTest {

    /// Verifies that every address that the product itself uses is accepted.
    ///
    /// Given: a collection, an identifier as the API returns it, a name that only resembles one, and a later version.
    /// Expect: all are plain.
    @ParameterizedTest(name = "{0}")
    @ValueSource(
        strings = {
            "/api/v0/acl-logs",
            "/api/v0/users/0a1b2c3d-0000-4000-8000-00000000abcd/effective-statements",
            "/api/v0/tickets/T-42",
            "/api/v0/groups/",
            "/api/v10/groups",
        }
    )
    @DisplayName("[#688] accepts the plain form of an address")
    void shouldAcceptWhenAddressIsPlain(String path) {
        assertThat(ApiAddress.isPlain(path)).isTrue();
    }

    /// Verifies that an address with a second spelling is recognized, whatever part of it is written differently.
    ///
    /// Given: encoded letters, question marks, plus signs and letters outside ASCII, versions that the framework reads
    /// as 0, and identifiers in capitals, without leading zeros or with a sign.
    /// Expect: none is plain.
    @ParameterizedTest(name = "{0}")
    @ValueSource(
        strings = {
            "/api/v0/%61cl-logs",
            "/api/v0/acl%2Dlogs",
            "/%61pi/v0/acl-logs",
            "/api/%760/acl-logs",
            "/api/v0/audit/a%3Fb/logs",
            "/api/v0/audit/a+b/logs",
            "/api/v0/audit/%C3%A9/logs",
            "/api/v0/audit/%20user/logs",
            "/api/v00/acl-logs",
            "/api/v0.0/acl-logs",
            "/api/vv0/acl-logs",
            "/api/version-0/acl-logs",
            "/api/v.0/acl-logs",
            "/api/v",
            "/api/v0/users/0A1B2C3D-0000-4000-8000-00000000ABCD",
            "/api/v0/users/a1b2c3d-0-4000-8000-abcd",
            "/api/v0/users/+a1b2c3d-0-4000-8000-abcd",
        }
    )
    @DisplayName("[#688] recognizes an address with a second spelling")
    void shouldRefuseWhenAddressIsWrittenDifferently(String path) {
        assertThat(ApiAddress.isPlain(path)).isFalse();
    }
}
