Feature: Message broker
  Requirements: docs/product/email.md.

  Rule: Start

    @feature/email @EMAIL-FR-0009 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0001: The Worker stops at its start when <setting> of RabbitMQ is <value>, names that setting and tries no default broker.
      Given a deployment whose other RabbitMQ settings are correct
      And a server that accepts connections on the same host at the configured port
      When the Worker starts and <setting> is <value>
      Then it stops with an error that names the setting
      And it has opened no connection to that server

      Examples:
        | setting       | value   |
        | the address   | missing |
        | the address   | blank   |
        | the user name | missing |
        | the password  | missing |
        | the port      | 70000   |
        | the host      | a name and a password |
        | the host      | an IPv6 address without brackets |
        | the list      | ending in a comma |

    @feature/email @EMAIL-FR-0009 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0012: Web stops at its start when <setting> of RabbitMQ is <value>, and names that setting.
      Given a deployment whose other RabbitMQ settings are correct
      When Web starts and <setting> is <value>
      Then it stops with an error that names the setting

      Examples:
        | setting       | value |
        | the address   | blank |
        | the user name | blank |
        | the password  | blank |
        | the port      | 70000 |

    @feature/email @EMAIL-FR-0009 @integration @medium
    Scenario: MESSAGE-BROKER-TC-0013: When the address, the user name or the password of RabbitMQ is missing, Web opens no connection to a broker at the default address.

    @feature/email @EMAIL-FR-0009 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0002: The Worker stops at its start and says why when RabbitMQ <problem>.
      Given a deployment with every RabbitMQ setting
      When the Worker starts while RabbitMQ <problem>
      Then it stops with an error that tells <cause>

      Examples:
        | problem                                               | cause                                             |
        | refuses connections                                   | that RabbitMQ cannot be reached                   |
        | accepts the connection and never answers              | that RabbitMQ cannot be reached                   |
        | refuses the password                                  | that the credentials are refused                  |
        | does not have the configured virtual host             | that the virtual host is refused                  |
        | has version 4.2                                       | the version that was found and that 4.3 is needed |
        | has a certificate of an authority that is not trusted | that the certificate is not trusted               |
        | has a certificate for another host                    | that the certificate does not belong to the host  |

    @feature/email @EMAIL-FR-0009 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0014: Web stops at its start and says why when RabbitMQ <problem>.
      Given a deployment with every RabbitMQ setting
      When Web starts while RabbitMQ <problem>
      Then it stops with an error that tells <cause>

      Examples:
        | problem                                   | cause                            |
        | refuses connections                       | that RabbitMQ cannot be reached  |
        | refuses the password                      | that the credentials are refused |
        | does not have the configured virtual host | that the virtual host is refused |

    @feature/email @EMAIL-FR-0009 @integration @medium
    Scenario Outline: MESSAGE-BROKER-TC-0015: <application> also stops at its start and says why when RabbitMQ <problem>.
      Given a deployment with every RabbitMQ setting
      When <application> starts while RabbitMQ <problem>
      Then it stops with an error that tells that cause

      Examples:
        | application | problem                                               |
        | Web         | accepts the connection and never answers              |
        | Web         | has version 4.2                                       |
        | Web         | has a certificate of an authority that is not trusted |
        | Web         | has a certificate for another host                    |
        | Web         | does not allow the user on the virtual host           |
        | Worker      | does not allow the user on the virtual host           |

    @feature/email @EMAIL-FR-0006 @EMAIL-FR-0009 @integration @high
    Scenario: MESSAGE-BROKER-TC-0016: An email that waits while Web and Worker cannot start because of RabbitMQ still waits afterwards, and is sent once after they started with a RabbitMQ that they can use.

    @feature/email @EMAIL-FR-0009 @integration @high
    Scenario: MESSAGE-BROKER-TC-0017: Web and Worker that start before RabbitMQ does wait for it, and become ready when it answers within the startup limit.

    @feature/email @EMAIL-FR-0009 @integration @medium
    Scenario: MESSAGE-BROKER-TC-0018: Web and Worker stop soon after the startup limit has passed without an answer of RabbitMQ, also when it accepts connections and stays silent.

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0009 @integration @high @automated
    Scenario: MESSAGE-BROKER-TC-0003: When RabbitMQ refuses the user name and password in the configured address, no output of the Worker that stops at its start holds that password.

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0009 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0011: A start of the Worker that fails because the configured RabbitMQ address <problem> names the setting of the address, and no output holds the password that is in it.
      Given RabbitMQ is configured only by an address that holds a user name and a password
      When the Worker starts and that address <problem>
      Then it stops with an error that names the setting of the address
      And the output holds no part of the password

      Examples:
        | problem                                                |
        | has letters instead of a port number                   |
        | has no host                                            |
        | has an unescaped @ followed by a colon in the password |
        | has an unescaped comma in the password                 |
        | has an unescaped slash in the password                 |

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0009 @integration @high @automated
    Scenario: MESSAGE-BROKER-TC-0024: When the Worker stops at its start with a RabbitMQ password that holds ${...}, no output holds that password, whether the placeholder names nothing or the password itself.

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0009 @integration @high @automated
    Scenario: MESSAGE-BROKER-TC-0025: A start of the Worker that fails because the list of RabbitMQ addresses skips a number names the setting, and no output holds the password that is in it.

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0009 @integration @high
    Scenario: MESSAGE-BROKER-TC-0019: No output of a Web that stops at its start holds the password in the configured RabbitMQ address, whether that address cannot be read or RabbitMQ refuses the password.

    @feature/email @EMAIL-FR-0009 @integration @high @automated
    Scenario: MESSAGE-BROKER-TC-0023: With TLS turned on, the Worker refuses to start with an amqp:// address, which would connect without TLS, and says to write amqps://.

    @feature/email @EMAIL-FR-0009 @integration @medium @automated
    Scenario: MESSAGE-BROKER-TC-0026: With a trust store and TLS not turned on, the Worker refuses to start and says to turn TLS on.

    @feature/email @EMAIL-FR-0009 @integration @high
    Scenario: MESSAGE-BROKER-TC-0004: With RabbitMQ and no mail server, Web and Worker start and become ready, and email is reported as not set up only because the mail server is missing.

    @feature/email @EMAIL-FR-0009 @integration @high
    Scenario: MESSAGE-BROKER-TC-0005: With TLS, a certificate of the supplied internal authority and a user who has only the documented permissions on its own virtual host, Web and Worker start and an email is sent once.

    @feature/email @EMAIL-FR-0009 @integration @medium @automated
    Scenario: MESSAGE-BROKER-TC-0006: An entry in the list of RabbitMQ addresses without a separate host and port is enough for the Worker to start and become ready.

    @feature/email @EMAIL-FR-0009 @integration @medium
    Scenario: MESSAGE-BROKER-TC-0021: Web and Worker start with a list of RabbitMQ addresses whose first one does not answer.

    @feature/email @feature/installation @EMAIL-FR-0009 @INSTALLATION-FR-0001 @integration @medium
    Scenario: MESSAGE-BROKER-TC-0007: The migration completes without any RabbitMQ setting and without a reachable broker.

  Rule: Outage after the start

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0006 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0008: While RabbitMQ <outage>, a running Worker is alive but not ready, and it is ready and takes messages again without a restart once RabbitMQ works.
      Given a ready Worker that has had no email to handle since its start
      When RabbitMQ <outage>
      Then the Worker reports that it is not ready and still reports that it is alive
      And it logs that RabbitMQ is unavailable, without the RabbitMQ password
      And once RabbitMQ works again the same Worker reports that it is ready and takes the next message from its queue

      Examples:
        | outage                                          |
        | is stopped                                      |
        | stops answering without closing its connections |

    @feature/email @EMAIL-FR-0006 @integration @high @automated
    Scenario Outline: MESSAGE-BROKER-TC-0022: While RabbitMQ <outage>, a running Web is alive but not ready, and it is ready again without a restart once RabbitMQ works.
      Given a ready Web
      When RabbitMQ <outage>
      Then Web reports that it is not ready and still reports that it is alive
      And once RabbitMQ works again the same Web reports that it is ready

      Examples:
        | outage                                          |
        | is stopped                                      |
        | stops answering without closing its connections |

    @feature/email @EMAIL-BR-0006 @EMAIL-FR-0006 @integration @medium
    Scenario: MESSAGE-BROKER-TC-0020: When the configured RabbitMQ address holds the password, a running Web and a running Worker each log an outage without it.

    @feature/email @EMAIL-FR-0006 @integration @medium
    Scenario: MESSAGE-BROKER-TC-0009: While RabbitMQ is down, the scheduled jobs of a running Worker that need no broker still run.

    @feature/email @EMAIL-FR-0006 @e2e @high
    Scenario: MESSAGE-BROKER-TC-0010: In a deployment whose RabbitMQ is stopped and started again, the Web and Worker pods become not ready and then ready without a container restart, and a test email sent afterwards arrives once.
