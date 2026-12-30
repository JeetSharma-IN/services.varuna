package com.varuna.os.admin;
import com.varuna.os.config.AppProperties;import com.varuna.os.user.*;import org.springframework.boot.ApplicationArguments;import org.springframework.boot.ApplicationRunner;import org.springframework.security.crypto.password.PasswordEncoder;import org.springframework.stereotype.Component;
@Component public class BootstrapAdminRunner implements ApplicationRunner {
 private final AppProperties props;private final UserRepository users;private final PasswordEncoder encoder;
 public BootstrapAdminRunner(AppProperties p,UserRepository u,PasswordEncoder e){props=p;users=u;encoder=e;}
 @Override public void run(ApplicationArguments args){String email=props.getAuth().getBootstrapAdminEmail();String password=props.getAuth().getBootstrapAdminPassword();if(email==null||email.isBlank()||password==null||password.isBlank())return;if(password.length()<14)throw new IllegalStateException("BOOTSTRAP_ADMIN_PASSWORD must be at least 14 characters.");if(users.existsByEmailIgnoreCase(email))return;UserEntity admin=new UserEntity(props.getAuth().getBootstrapAdminName(),email.trim().toLowerCase(),encoder.encode(password));admin.getRoles().clear();admin.getRoles().add(UserRole.ADMIN);admin.setEmailVerified(true);users.save(admin);}
}
