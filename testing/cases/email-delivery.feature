Feature: Email delivery
  Requirements: docs/product/email.md.

  Rule: Result of an attempt

    @feature/email @EMAIL-BR-0003 @integration @high
    Scenario Outline: EMAIL-DELIVERY-TC-0001: When <event>, the email is Retrying with the reason "<reason>" and has not been accepted.
      Given an email that is due for its first attempt
      When <event>
      Then it is Retrying with the reason "<reason>" and the next attempt is 1 minute later

      Examples:
        | event                                                             | reason                 |
        | the host name is not found                                        | connection_failed      |
        | the connection is refused                                         | connection_failed      |
        | the server accepts the connection and never answers               | connection_failed      |
        | the connection is lost during the TLS handshake                   | connection_failed      |
        | the connection is lost after the greeting                         | connection_failed      |
        | the connection is lost while signing in                           | connection_failed      |
        | the server never answers to signing in                            | connection_failed      |
        | the connection is lost after the recipient and before the content | connection_failed      |
        | the server answers 421 as its greeting                            | temporary_server_error |
        | the server answers 454 to STARTTLS                                | temporary_server_error |
        | the server answers 454 to signing in                              | temporary_server_error |
        | the server answers 451 to the sender                              | temporary_server_error |
        | the server answers 450 to the recipient                           | temporary_server_error |
        | the server answers 451 to the start of the content                | temporary_server_error |
        | the server answers 452 after the whole content                    | temporary_server_error |

    @feature/email @EMAIL-BR-0003 @EMAIL-FR-0005 @integration @high
    Scenario Outline: EMAIL-DELIVERY-TC-0002: When <event>, the email is Failed with the reason "<reason>" at once and is not tried again.
      Given an email that is due for its first attempt
      When <event>
      Then it is Failed with the reason "<reason>" and no further attempt is made

      Examples:
        | event                                                        | reason                |
        | STARTTLS is required and the server does not offer it        | tls_unavailable       |
        | the certificate of the server has an unknown authority       | certificate_invalid   |
        | the certificate of the server has expired                    | certificate_invalid   |
        | the certificate of the server is for another host            | certificate_invalid   |
        | the server answers 535 to signing in                         | authentication_failed |
        | a user name is set and the server offers no way to sign in   | authentication_failed |
        | the server answers 550 to the sender                         | sender_refused        |
        | the server answers 550 to the recipient                      | recipient_refused     |
        | the server answers 554 as its greeting                       | server_refused        |
        | the server answers 502 to EHLO                               | server_refused        |
        | the server offers STARTTLS and then answers 554 to it        | server_refused        |
        | the server answers 554 to the start of the content           | message_rejected      |
        | the server answers 554 after the whole content               | message_rejected      |
        | the stored password cannot be decrypted with its key present | secret_unreadable     |
        | the recipient address has Vietnamese letters before the @    | invalid_recipient     |
        | no mail server is configured when it is due                  | not_configured        |
        | something else goes wrong before the content                 | processing_error      |

    @feature/email @EMAIL-BR-0003 @integration @high
    Scenario Outline: EMAIL-DELIVERY-TC-0003: When <event>, the email is Unknown and is never sent again.
      Given an email whose content is being sent
      When <event>
      Then it is Unknown because sending was interrupted
      And no further attempt is made, also after the Worker restarts

      Examples:
        | event                                                          |
        | the connection is lost in the middle of the content            |
        | the connection is lost after the content and before the answer |
        | the server never answers after the content                     |
        | the Worker is killed before the answer                         |

    @feature/email @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0004: An email that the server accepted is Sent, also when the connection breaks right after the answer.

    @feature/email @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0005: A server that keeps answering slowly enough to avoid every single time-out cannot hold an attempt longer than 60 seconds, and the email is then Retrying when the content had not started, and Unknown when it had.

    @feature/email @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0006: Whatever the server answers and wherever the connection breaks, a server that answers truthfully never accepts one email twice.

  Rule: Secure connection

    @feature/email @EMAIL-FR-0005 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0007: Neither the user name, the password, an address nor content is sent before the connection is encrypted and the certificate accepted, also when a server announces STARTTLS and then refuses it.

    @feature/email @EMAIL-FR-0005 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0008: A server with a certificate of an internal authority is accepted only when the deployment supplies that authority, and its expiry and host name are still checked.

    @feature/email @EMAIL-FR-0005 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0009: With an internal authority supplied, servers of the default public authorities are still accepted by email, and no other connection of the application trusts the internal one.

    @feature/email @EMAIL-FR-0005 @integration @medium
    Scenario: EMAIL-DELIVERY-TC-0010: With a malformed file of authorities the Worker stops with a message that names the setting.

  Rule: Attempts and time

    @feature/email @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0011: An email that always meets a temporary problem is tried 5 times, with 1, 5, 30 and 120 minutes between the attempts and never earlier, and is then Failed with the last reason.

    @feature/email @EMAIL-BR-0003 @integration @medium
    Scenario: EMAIL-DELIVERY-TC-0012: An email that fails for different temporary reasons and then succeeds is Sent once, with the same message identity in every attempt.

    @feature/email @EMAIL-BR-0004 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0013: An email that was never tried before its latest time is Expired, and nothing is sent for it, whether or not a message about it still arrives.

    @feature/email @EMAIL-BR-0004 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0014: An email whose next attempt would be after its latest time is Failed at once with the last reason, and one that is Retrying when that time passes is Failed and not Expired.

    @feature/email @EMAIL-BR-0005 @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0015: While the key of the stored password is missing, an email is Retrying, it is sent when the key is back before the last attempt, and is otherwise Failed for the missing key with the stored password kept.

    @feature/email @EMAIL-FR-0001 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0016: An ordinary waiting email uses the mail server that is saved when it is sent, and after removal is Failed because none is configured.

  Rule: Asking for an email

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0017: An email is requested only together with the change that asks for it: when that change is rolled back, nothing is sent.

    @feature/email @EMAIL-BR-0002 @integration @high
    Scenario Outline: EMAIL-DELIVERY-TC-0018: The feature that asked for an email learns that it is <state>, and when the feature cannot store that, the email does not change either.
      Given a feature that asked for an email
      When the email becomes <state> and the feature fails to store it
      Then neither the email nor the feature shows <state>
      And both show a final result once the feature works again

      Examples:
        | state   |
        | Sent    |
        | Failed  |
        | Unknown |
        | Expired |

    @feature/email @EMAIL-BR-0002 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0019: When the feature refuses to prepare an email, it is Cancelled with the reason of the feature and no connection to a mail server is made.

    @feature/email @EMAIL-BR-0002 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0020: An email that is Sent, Failed, Unknown, Cancelled or Expired never changes its state again, whatever message, late result or clean-up follows.

  Rule: Interruptions

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0021: A request for an email that reaches a running Web while RabbitMQ is down is accepted and stored, and the email is sent once when RabbitMQ is back, also when Web and Worker were stopped during the outage and started after it.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario Outline: EMAIL-DELIVERY-TC-0022: An email whose message RabbitMQ <problem> is published again and sent once.
      Given an email that was just requested
      When RabbitMQ <problem> and works normally afterwards
      Then the email is sent exactly once

      Examples:
        | problem                                |
        | returns as not deliverable             |
        | does not confirm                       |
        | does not answer within 10 seconds      |
        | confirmed and then lost with its queue |

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0023: A retry whose message is lost is still attempted, and one whose message arrives early is attempted at its time and not dropped for good.

    @feature/email @EMAIL-FR-0006 @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0024: When the message of one email is delivered several times, to several Workers at once or again after it was sent, the email is prepared and sent once.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0025: While the database is unreachable no waiting email becomes Failed or is lost, however often its message comes back, and each is sent once afterwards when its latest time has not passed.

    @feature/email @EMAIL-FR-0006 @EMAIL-BR-0003 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0026: When the result of an accepted email cannot be stored, the email ends Unknown and is not sent again.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0027: An email whose preparation always breaks ends Failed on its first attempt and on a retry alike, and other emails are sent meanwhile.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0028: A feature that breaks while the clean-up ends its emails neither stops the clean-up of others nor causes a message to be sent, and its emails end once it works again.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0029: A Worker that is asked to stop while sending finishes that email with its real result and starts no other.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0030: When a Worker is killed before it starts sending, another one sends the email once.

    @feature/email @EMAIL-FR-0006 @integration @high
    Scenario: EMAIL-DELIVERY-TC-0031: Messages in RabbitMQ with an unknown email, another attempt number or unreadable content cause no email and do not stop the others.

    @feature/email @EMAIL-FR-0006 @integration @medium
    Scenario: EMAIL-DELIVERY-TC-0032: Two Workers that clean up at the same time end each overdue email once.

    @feature/email @EMAIL-FR-0006 @integration @medium
    Scenario: EMAIL-DELIVERY-TC-0034: When a RabbitMQ older than 4.3 replaces the one that a running Worker used, the Worker reports the version, is not ready and sends nothing, and the waiting emails are sent once when a supported one is back.

    @feature/email @EMAIL-FR-0006 @integration @high @automated
    Scenario: EMAIL-DELIVERY-TC-0035: A feature that requests an email outside a transaction is refused, and no email is stored or sent.
