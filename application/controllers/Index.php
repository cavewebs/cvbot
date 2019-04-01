<?php

defined('BASEPATH') OR exit('No direct script access allowed');

// use \Dompdf\Dompdf;

class Index extends My_Controller {
	public function __construct() {
    parent::__construct();
    $this->load->model('Main_model');
    $this->load->model('Cv_maker_model');
    $this->load->model('Cv_editor_model');
    $this->load->helper('url');
  }

	public function home() {
		// $this->header($this->site_name." | Free and Easy to use football/soccer data API ");
    if($this->session->loggedin){
      $data['cvs'] = $this->Main_model->list_cvs($this->Main_model->user_id());
      // $u_cv_id = $this->db->get_where('user_cvs', array('uc_id'=>))
      // $data['pending_cv'] = $this->db->get_where('cv_progress', array('cp_uc_id'=>$u_cv_id, 'cp_status'=>0))->row();
    }
    else{
      $data['nextUrl'] = 'signin';
      $session_data = array('nextUrl'=>'signin');
      $this->session->set_userdata($session_data);
    }
      $this->load->view('loggedin', $data);
	}
	public function pricing() {
    $this->header($this->site_name." | Pricing ");
    $this->load->view('pricing');
    $this->load->view('footer');
  }
	public function contact() {
		$this->header($this->site_name." | Contact Us ");
		$this->load->view('contact');
		$this->load->view('footer');
	}

  public function about() {
  $this->header($this->site_name." | About QuickCV ");  
  $this->load->view('about');
  $this->load->view('footer');  
  }

  public function docs() {
    $this->header($this->site_name." | Easy Football API Documentation ");
    $this->load->view('docs');
    $this->load->view('footer');
  }

function check_last_id(){
  $this->load->helper('string');
          $code = random_string('numeric', 8);
  $this->session->set_userdata('cvd', $code);
  echo $this->session->userdata['cvd']."->empID=";
  echo $this->session->userdata['empId']." and emp->";
      $e_name = $this->session->userdata['j_emp'];
echo $e_name;
}
	public function coverage() {
		$data['competitions'] = $this->Main_model->get_competitions();
		$data['free'] = $this->db->query('SELECT pc_com_id FROM plan_competitions WHERE pc_plan ="FREE"')->result();
		$data['standard'] = $this->db->get_where('plan_competitions', array('pc_plan'=>'STANDARD'))->result();
		$this->header($this->site_name." | competitions Covered");
		$this->load->view('coverage', $data);
		$this->load->view('footer');
	}

  public function check_session($ses) {
      if($this->session->userdate[$ses]){
        return true;
      } else {
        return false;
      }
  }    
  public function donation() {
    $user= $this->db->get_where('users', array('user_email'=>$this->session->demail))->row();
    if($user){
    $data['user'] = $user;   
    $data['trx_ref'] = "QCV-".$user->user_id."-".time(); } else { $data['trx_ref'] = "QCV-dn0-".time(); $data['user'] = "donor";} 
    $this->header($this->site_name." | Donate to QuickCV ");
    $this->load->view('donate', $data);
    $this->load->view('footer');
    
  }

  public function start_donation() {
    $this->load->helper('form');
    $amt = $this->input->post('amt', true);
    $trx = $this->input->post('trx', true);
    $userid = $this->input->post('userid', true);
    if($this->db->insert('subscriptions', array('s_userid'=>$userid, 's_ref'=>$trx, 's_amt'=>$amt))){
      echo "true";
    }
  }


  public function donation_success(){
    $this->load->library('curl');
    $this->load->helper('form');
    $txref = $_GET['txref'];
    echo $txref;    
      if ($txref) {
      $trnrecord = $this->db->get_where('subscriptions', array('s_ref'=>$txref))->row();
      if ($trnrecord){    
        $ref = $trnrecord->s_ref;
        $amount = $trnrecord->s_amt; //Correct Amount from Server
        $currency = "NGN"; //Correct Currency from Server
        $query = array(
            // "SECKEY" => "FLWSECK-e6db11d1f8a6208de8cb2f94e293450e-X",
            "SECKEY" => "FLWSECK-e6ec633ceeda5974fcb4294ff2d24f66-X",
            "txref" => $ref
        );
        $data_string = json_encode($query);
                      
          // $ch = curl_init('https://ravesandboxapi.flutterwave.com/flwv3-pug/getpaidx/api/v2/verify');                                                                      
          $ch = curl_init('https://api.ravepay.co/flwv3-pug/getpaidx/api/v2/verify');                                                                      
          curl_setopt($ch, CURLOPT_CUSTOMREQUEST, "POST");
          curl_setopt($ch, CURLOPT_POSTFIELDS, $data_string);                                              
          curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
          curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
          curl_setopt($ch, CURLOPT_HTTPHEADER, array('Content-Type: application/json'));
          $response = curl_exec($ch);
          $header_size = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
          $header = substr($response, 0, $header_size);
          $body = substr($response, $header_size);
          curl_close($ch);
          $resp = json_decode($response, true);
          $paymentStatus = $resp['data']['status'];
          $paymentRef = $resp['data']['flwref'];
          $chargeResponsecode = $resp['data']['chargecode'];
          $chargeAmount = $resp['data']['amount'];
          $paymentPlan = $resp['data']['paymentplan'];
          $chargeCurrency = $resp['data']['currency'];
          $startdate = $resp['data']['meta'][0]['updatedAt'];
          $interval = $resp['data']['meta'][0]['metavalue'];
          // echo $paymentStatus = $resp['data']['meta'][0]['updatedAt'];
          if (($chargeResponsecode == "00" || $chargeResponsecode == "0") && ($chargeAmount == $amount)  && ($chargeCurrency == $currency)) {
              $s_userid = $trnrecord->s_userid;
              $startdate1 = strtotime($startdate);
            $updateData = array(
              's_expires'=> "Never",
              's_date'=> $startdate,
                  's_plan'=>"Donation",
              's_flwref'=>$paymentRef,
              's_status'=> $paymentStatus
           );
            $where = 's_id = "'.$trnrecord->s_id.'"';
            // $updatePay = $this->db->update_string('subscriptions', $updateData, $where);
            $updatePay = $this->db->update('subscriptions', $updateData, $where);
            if ($updatePay){
              $cardDetails = array(
                'uc_cardno'=> $resp['data']['card']['cardBIN']." xxxx xxxx ".$resp['data']['card']['last4digits'],
                'uc_expiry'=> $resp['data']['card']['expirymonth']."/".$resp['data']['card']['expiryyear'],
                'uc_vendor'=> $resp['data']['card']['type'],
                'uc_lifetoken'=> $resp['data']['card']['life_time_token'],
                'uc_userid'=> $s_userid
             );

              $recordCard = $this->db->insert('user_cards', $cardDetails);
              $metaname = "Donation";
                     
            }
            if($recordCard){
              $data = array(
                "feedback"=>[
                  "b"=>"Thank you so much, for your Kind donation.",
                  "f"=>"We are so excited and really grateful for this show of love and support"
                ],
                "nextUrl"=>"create_new_cv");   
                  $_SESSION['home_message'] = $data;  
                 $this->session->mark_as_temp('home_message', 40); 
            redirect(site_url());
            }
                //Give Value and return to Success page
          } 
          else {
               $data = array(
                "feedback"=>[
                  "b"=>"Unfortunately your donation was not successful, reason is  $paymentStatus",
                  "f"=>"Do try again, or contact support for additional help",
                ],
                "nextUrl"=>"create_new_cv");   
          echo json_encode($data);
          }//
          }//if trnrecord 
          else{
        redirect(site_url('dashboard?status=no_trxref'));
        } 
    }//if trnx
  }

  function submit_contact(){
    $this->load->helper('form');
    $this->load->library('form_validation');
    $this->load->library('email');
    $msg = $this->input->post('contactmsg', true);
    $email = $this->input->post('email', true);
    $name = $this->input->post('name', true);
    $subject = $this->input->post('subject', true);
    // $this->form_validation->set_error_delimiters('', '');
    $this->form_validation->set_rules('contactmsg', 'Message', 'trim|required|min_length[10]');
    $this->form_validation->set_rules('email', 'Email', 'trim|required|valid_email');
    $this->form_validation->set_rules('name', 'Name', 'trim|required');
    $this->form_validation->set_rules('subject', 'subject', 'trim|required');
    if ($this->form_validation->run() === FALSE){
      echo validation_errors();
    } else {
      $body = "Subject". $subject."<br> <br>". $msg."<br> <br>From: ". $name ;
      $this->email->from($email, $name);
      $this->email->to($email);
      $this->email->subject("Contat Form From QuickCV with Subject ".$subject);
      $this->email->message($body);
      $this->email->set_mailtype('html');
      $this->email->send();

      echo "true";
    }
  }
  function check_redirect(){
    if($this->session->loggedin){
        $data = array(
              "feedback"=>[
                "b"=>"Thank you so much, ".$_SESSION['uname'].", You have successfully subscibed for the $metaname plan",
                "f"=>"You have unlocked access to a whole new possibilities"],
                 "nextUrl"=>"create_new_cv"
              ); 
              $_SESSION['home_message'] = $data;  
             $this->session->mark_as_temp('home_message', 40); 
      redirect(site_url());
    } else {
      $data = array(
          "feedback"=>[
            "a"=>"Sorry the page you tried to visit requires you to login",
            "b"=>"What is your Email, let me check if you are registered",
            ],
          "nextUrl"=>"signin");   
            $_SESSION['home_message'] = $data;  
           $this->session->mark_as_temp('home_message', 40); 
            redirect(site_url());
    }
  }


  public function new_cv_parser_post() {
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $cv_id = $this->session->userdata['cv_id'];  
      $cv_sec = $this->uri->segment(3);
      $cv_item = $this->uri->segment(2);
      $this->Cv_maker_model->new_cv_maker($chat_msg, $cv_id, $cv_sec, $cv_item);
    } //session found for cv

public function list_cv_to_preview(){
  $data = $this->Main_model->list_cvs();
  $tt = "'Choose CV Template '";

  $totcv = $data->num_rows();
  $cvs = $data->result();
  $feedback[] = "There are $totcv CVs on your account, below you will find the links to preview and download";
  foreach ($cvs as $i => $value) {
  $pg = "'preview_cv/".$value->uc_title."'";
  $dd = 'onclick="puyModal({title:'.$tt.',loadPage:'.$pg.', showFooter: true})"';
  $feedback[] =  "CV ".($i+1)." <a href='#' class='by'".$dd." >Click to Preview!</a>
  ";
  $preview_link[] = $value->uc_title;
  }
  $data = array(
  "feedback"=>$feedback,
  "preview_link"=>$preview_link,
  "nextUrl"=>"create_new_cv");   
  echo json_encode($data);
}

  public function cv_designs_get() {
    $gq  = $this->uri->segment(2);
    $cv_id = $this->session->userdata['preview_cv_id'];
    $data = $this->Cv_maker_model->preview_cv($cv_id);
    $this->load->view('cv'.$gq, $data); 
  } 

  public function download_cv_post() {
    $template  = $this->uri->segment(2);
    $cv_id = $this->session->userdata['preview_cv_id'];
    $basic = "basic";
    $standard = "standard";
    if($this->Main_model->check_freeplan_cv_id($cv_id)){
    $reason = $this->Main_model->check_downloads($cv_id);
   if($reason){
    $data = array(
        "feedback"=>[
          "a"=>"Great Job, Your CV is ready, please <a href='download_now/".$template."'><b>Click Here </b></a> to Download",
          "b"=>"Donations are Welcome if you please. <a href='#' onclick='donate()'><b>Donate Now</b></a>",
        ],
        "nextUrl"=>"create_new_cv");   
          echo json_encode($data);
    } else{
      $data = array(
        "feedback"=>[
          "a"=>"Sorry, you are on the <b>FREE Plan</a> and you have exhuasted your allowed number of Downloads",
          "e"=>"In order to access unlimited downloads, please <a href='#' onclick='upgrade(".$basic.")'><b>Upgrade</b></a> to the BASIC Plan for Just &#163;1.00 (&#20A6;473); You own your CV forever and will never have to pay for it again ",
          "b"=>"Need More than 1 CV? <a href='#' onclick='upgrade(".$standard.")'><b>Upgrade</b></a> to the STANDARD plan for Just &#163;5.00; Create Unlimited  CVs for yourself and own them forever",
          "c"=>"<a href='#' onclick='pricing()'>Click Here</a> for additional pricing info",
        ],
        "nextUrl"=>"create_new_cv_post");   
          echo json_encode($data);
    }
     }
    else{
      $data = array(
        "feedback"=>[
      "a"=>"Sorry, you are on the <b>FREE Plan</b>. You can only download one (1) resume/CV",
          "e"=>"In order to access unlimited Resumes and downloads, please <a href='#' onclick='upgrade(".$basic.")'><b>Upgrade</b></a> to the <b>BASIC</a> Plan for Just &#163;1.00 (&#8358;475.30); You own your CV forever and will never have to pay for it again ",
          "b"=>"Need More than 1 CV? <a href='#' onclick='upgrade(".$standard.")'><b>Upgrade</b></a> to the STANDARD plan for Just &#163;5.00 (&#8358;2,370.40); Create Unlimited  CVs for yourself and own them forever",
          "c"=>"<a href='#' onclick='pricing()'>Click Here</a> for additional pricing info",],
        "nextUrl"=>"create_new_cv");   
          echo json_encode($data);
    }
  } 

 public function download_now() {
    $cv_id = $this->session->userdata['preview_cv_id'];
    
      $data = $this->Cv_maker_model->preview_cv($cv_id);
      $template  = $this->uri->segment(2);
          
      $this->load->library('pdf'); // change to pdf_ssl for ssl
      $filename = $this->session->userdata['uname']."_CV";
      $html = $this->load->view($template, $data, true); 
      // echo $html;
      $this->dompdf->loadHtml($html);
      
      // (Optional) Setup the paper size and orientation
      $this->dompdf->setPaper('A4', 'potrait');
      
      // Render the HTML as PDF
      $this->dompdf->render();
          
          // Output the generated PDF (1 = download and 0 = preview)
      $this->dompdf->stream($filename."pdf", array("Attachment"=>1));
      $this->Main_model->update_download($cv_id);
   
  } 

  public function preview_cv_post() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $cv_id = $this->uri->segment(2);
    $this->session->set_userdata('preview_cv_id', $cv_id);  
    $msg = trim($this->input->post('message', true));
    // if(strtolower($msg)=='preview' or $cv_id>0){

    $data = $this->Cv_maker_model->preview_cv($cv_id);
      $this->load->view('cv1', $data); 
      
  } 

  public function cv_name_post() {
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $cv_id = $this->Main_model->create_cv_name();
      if($cv_id){
        $this->session->set_userdata('cv_id', $cv_id);
          $data = array(
        "feedback"=>[
          "a"=>"I will need you to provide me with your <b>Personal Info</b>; Make sure it is accurate and the same with what is on your certificates.",
          "e"=>"Employers are less likely to believe you when your personal information on your CV and certificates do not tally ",
          "b"=>"What is your Surname? (Some refer to it as Last Name or Family Name)"
        ],
        "nextUrl"=>"new_cv_parser/l_name/bio");   
          echo json_encode($data);
               // $this->new_cv_parser_post($cv_id);

     }
    else {
    $data = array(
        "feedback"=>[
          "a"=>"I could not create a new CV, can we try again one more time please?"
        ],
        "nextUrl"=>"create_new_cv");   
       echo json_encode($data);
     }
  }
    
 
  public function create_new_cv_post() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $chat_msg = trim($this->input->post('message', true));
    if($this->session->userdata['demail']){
      if(strtolower($chat_msg) ==='new'){
        $this->cv_name_post();
        exit();
      }
      if(strtolower($chat_msg) ==='preview'){
      $this->list_cv_to_preview();
      exit();
      }
       if(strtolower($chat_msg) ==='logout'){
      $this->logout();
      exit();
      }
      if(strtolower($chat_msg) ==='edit'){
        $this->Cv_editor_model->edit_cv_post();
        exit();
      } else
      {
        $data = array(
          "feedback"=>[
            "a"=>$chat_msg ." is not a valid response. Please reply with either Logout, New or Preview"
          ],
          "nextUrl"=>"create_new_cv");   
         echo json_encode($data);
         exit();
      }
    }//there's sessoion
    else
    {
      $data = array(
          "feedback"=>[
            "a"=>"Unfortunately, am unable to identify you, please what's your email address?"
          ],
          "nextUrl"=>"signin");   
         echo json_encode($data);
    }
  }

  public function signin() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $email = strtolower(trim($this->input->post('message', true)));
    $session_email = array('demail'=>$email);
    $this->session->set_userdata($session_email);
    $this->form_validation->set_rules('message', 'Email', 'trim|valid_email|required');
    if ($this->form_validation->run() === FALSE)
      {   
        $data = array(
          "feedback"=>[
            "a"=>"Oh oh, that does not look like an email to me, wanna try again?"
          ],
          "nextUrl"=>"signin");   
         echo json_encode($data);
      }
      else {
          $email = $this->input->post('message', true);
          // $password = hash('ripemd128', $this->input->post('siPswd', true));

          $query = $this->db->get_where('users', array('user_email' => $email));

          $result = $query->row();
          if($result) {
            $session_name = array('uname'=>$result->user_name, 'demail'=>$result->user_email);
            $this->session->set_userdata($session_name);
             $data = array("feedback"=>[
              "s"=>"Welcome back ".$_SESSION['uname'], 
              "b" => "Please what is your password"],
              "nextUrl"=>"login_now"
            );
            echo  json_encode($data);
          } 
          else { 
            $data = array("feedback"=>[
              "s"=>"Looks like your first time here huh, cos the email '$email' is not in my records.", 
              "b" => "If you made a mistake entering the email address simply reply with the correct email.", 
              "c" => "If this is your first time or you want to create a new account, simply reply with 'yes' (without quotes) and I will create a new account for you. "],
              "nextUrl"=>"register"
            );
            echo  json_encode($data);
          }
        }
      }

	public function login_get() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $pswd = $this->input->post('message', true);
    $email = $this->session->userdata['demail'];
    $uname = $this->session->userdata['uname'];
    if(strtoupper(trim($pswd))=="FP"){
      if($this->Main_model->reset_pass($email)){
      $data = array("feedback"=>[
              "s"=>"Hi $uname, sorry to know you forgot your password", 
              "b" => "Please check your email and enter the 8 digit code sent to you as a reply below", 
              "c" => "Dont forget to check your SPAM or JUNK folders"],
              "nextUrl"=>"reset"
            );
            echo  json_encode($data);
          }//sent email 
          else{
            $data = array("feedback"=>[
              "s"=>"I am not sure what happened, but I was unable to send an email to you.", 
              "b" => "Please check your internet connection and try again"], 
              "nextUrl"=>"login_now"
            );
            echo  json_encode($data);

          }//couldnt send email

    }//Request to reset password
    else {
    $this->form_validation->set_error_delimiters('', '');
    $this->form_validation->set_rules('message', 'Password', 'trim|required|min_length[6]|max_length[32]');
    if ($this->form_validation->run() === FALSE)
      {   
        $erros[] = validation_errors();
        $data = array(
          "feedback"=>$erros,
          "nextUrl"=>"login_now");   
         echo json_encode($data);
      }
      else {
          $password = hash('ripemd128', $pswd);

          $query = $this->db->get_where('users', array('user_email' => $email, 'user_pswd'=>$password));

          $result = $query->row();

          if($result) {
            $this->session->set_userdata('loggedin', TRUE);
            // redirect(site_url(), 'refresh');

            $cvs = $this->Main_model->list_cvs();
            if($cvs->num_rows()>0){
             
              $data = array("feedback"=> [
                "s"=>"GREAT, now I am sure you are ".$_SESSION['uname'].", Give me a minute let me pull up your CVs", 
                "c" => "I found ".$cvs->num_rows()." CVs in your account",
                // "a" => "Reply with 'Edit' (without quotes) if you want to edit a CV",
                "d" => "Reply with <b>'preview'</b> (without quotes) if you want to preview and download a CV",
                "e" => "Reply with 'New' (without quotes) if you want to create a new CV"],
                "nextUrl"=>"create_new_cv"
              );
          
            }
            else{
              $data = array("feedback"=>[
                "s"=>"Welcome back ".$_SESSION['uname'], 
                "b" => "Just a Minute let me pull up your CVs", 
                "c" => "I found no CVs in your account",
                "e" => "Reply with 'New' (without quotes) if you would like to create a new CV"],
             "nextUrl"=>"create_new_cv"
              );
            }
            echo  json_encode($data);
        } 
          else { 
            $data = array("feedback"=>[
              "s"=>"That password is not valid, are you sure you are really ".$this->session->userdata['uname']."?", 
              "b" => "Please check your entry and try again. I might Block your acces if you fail to get the correct password after 3 more attempts.", 
              "c" => "If you have forgotten your password, reply with FP and I will help you recover your password"],
              "nextUrl"=>"login_now"
            );
            echo  json_encode($data);
          }
        }
      }//else if no request to reset password FP
  }
  
  public function name_get() {
    $this->load->helper('form');
    $this->load->library('form_validation');
    $this->load->helper('string');
    $this->load->library('email');
    $this->load->library('user_agent');  
    $uname = $this->input->post('message', true);
    $session_name = array('uname'=>$uname);
    $this->session->set_userdata($session_name);
    $this->form_validation->set_rules('message', 'Name', 'trim|required');
	  if ($this->form_validation->run() === FALSE)
	    {   
        $data = array(
          "feedback"=>[
            "a"=>"Oh oh, that does not look like a name to me, wanna try again?"
          ],
          "nextUrl"=>"get_name");   
         echo json_encode($data);
	    }
    	else {
        if (!isset($_SESSION['demail']) || !isset($_SESSION['uname'])){
          $data = array(
            "feedback"=>["s"=>"This does not happen too often, there is a problem I can't figure out, can you please start over again?"],
          "nextUrl"=>"signin"
            );
          echo json_encode($data);
        }else{
        $email = $_SESSION['demail'];
        $name = $_SESSION['uname'];
        $code = random_string('numeric', 8);
        $subject = $name. ' Verify your account on Quick CV ';
        $from_name = 'Timchosen From Quick CV';
          // Get full html:   
  $body = <<<DBD
    <!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
    <html style="width:100%;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;padding:0;Margin:0;">
     <head> 
      <meta charset="UTF-8"> 
      <meta content="width=device-width, initial-scale=1" name="viewport"> 
      <meta content="telephone=no" name="format-detection"> 
      <title>timchosen@gmail.com</title> 
      <!--[if (mso 16)]>
        <style type="text/css">
        a {text-decoration: none;}
        </style>
        <![endif]--> 
      <!--[if gte mso 9]><style>sup { font-size: 100% !important; }</style><![endif]--> 
      <style type="text/css">
    @media only screen and (max-width:600px) {p, ul li, ol li, a { font-size:16px!important; line-height:150%!important } h1 { font-size:30px!important; text-align:center; line-height:120%!important } h2 { font-size:26px!important; text-align:center; line-height:120%!important } h3 { font-size:20px!important; text-align:center; line-height:120%!important } .es-menu td a { font-size:16px!important } .es-header-body p, .es-header-body ul li, .es-header-body ol li, .es-header-body a { font-size:16px!important } .es-footer-body p, .es-footer-body ul li, .es-footer-body ol li, .es-footer-body a { font-size:16px!important } .es-infoblock p, .es-infoblock ul li, .es-infoblock ol li, .es-infoblock a { font-size:12px!important } *[class="gmail-fix"] { display:none!important } .es-m-txt-c { text-align:center!important } .es-m-txt-r { text-align:right!important } .es-m-txt-l { text-align:left!important } .es-m-txt-r img, .es-m-txt-c img, .es-m-txt-l img { display:inline!important } .es-button-border { display:block!important } a.es-button { font-size:20px!important; display:block!important; border-width:10px 0px 10px 0px!important } .es-btn-fw { border-width:10px 0px!important; text-align:center!important } .es-adaptive table, .es-btn-fw, .es-btn-fw-brdr, .es-left, .es-right { width:100%!important } .es-content table, .es-header table, .es-footer table, .es-content, .es-footer, .es-header { width:100%!important; max-width:600px!important } .es-adapt-td { display:block!important; width:100%!important } .adapt-img { width:100%!important; height:auto!important } .es-m-p0 { padding:0px!important } .es-m-p0r { padding-right:0px!important } .es-m-p0l { padding-left:0px!important } .es-m-p0t { padding-top:0px!important } .es-m-p0b { padding-bottom:0!important } .es-m-p20b { padding-bottom:20px!important } .es-mobile-hidden, .es-hidden { display:none!important } .es-desk-hidden { display:table-row!important; width:auto!important; overflow:visible!important; float:none!important; max-height:inherit!important; line-height:inherit!important } .es-desk-menu-hidden { display:table-cell!important } table.es-table-not-adapt, .esd-block-html table { width:auto!important } table.es-social td { display:inline-block!important } table.es-social { display:inline-block!important } }
    #outlook a {
      padding:0;
    }
    .ExternalClass {
      width:100%;
    }
    .ExternalClass,
    .ExternalClass p,
    .ExternalClass span,
    .ExternalClass font,
    .ExternalClass td,
    .ExternalClass div {
      line-height:100%;
    }
    .es-button {
      mso-style-priority:100!important;
      text-decoration:none!important;
    }
    a[x-apple-data-detectors] {
      color:inherit!important;
      text-decoration:none!important;
      font-size:inherit!important;
      font-family:inherit!important;
      font-weight:inherit!important;
      line-height:inherit!important;
    }
    .es-desk-hidden {
      display:none;
      float:left;
      overflow:hidden;
      width:0;
      max-height:0;
      line-height:0;
      mso-hide:all;
    }
    </style> 
     </head> 
     <body style="width:100%;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;padding:0;Margin:0;"> 
      <div class="es-wrapper-color" style="background-color:#CCCCCC;"> 
       <!--[if gte mso 9]>
          <v:background xmlns:v="urn:schemas-microsoft-com:vml" fill="t">
            <v:fill type="tile" color="#cccccc"></v:fill>
          </v:background>
        <![endif]--> 
       <table class="es-wrapper" width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;padding:0;Margin:0;width:100%;height:100%;background-repeat:repeat;background-position:center top;"> 
         <tr style="border-collapse:collapse;"> 
          <td valign="top" style="padding:0;Margin:0;"> 
           <table class="es-content" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;"> 
             <tr style="border-collapse:collapse;"> 
              <td class="es-adaptive" align="center" style="padding:0;Margin:0;"> 
               <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#EFEFEF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#efefef" align="center"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:40px;padding-right:40px;"> 
                   <!--[if mso]><table width="520" cellpadding="0" cellspacing="0"><tr><td width="250" valign="top"><![endif]--> 
                   <table class="es-left" cellspacing="0" cellpadding="0" align="left" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:left;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="250" align="left" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-infoblock" align="left" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;">Verify your account on Quick CV</p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> 
                   <!--[if mso]></td><td width="20"></td><td width="250" valign="top"><![endif]--> 
                   <table class="es-right" cellspacing="0" cellpadding="0" align="right" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;float:right;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="250" align="left" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td class="es-infoblock" align="right" style="padding:0;Margin:0;line-height:14px;font-size:12px;color:#CCCCCC;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:12px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:14px;color:#CCCCCC;"><br></p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> 
                   <!--[if mso]></td></tr></table><![endif]--> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> 
           <table class="es-content" cellspacing="0" cellpadding="0" align="center" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;table-layout:fixed !important;width:100%;"> 
             <tr style="border-collapse:collapse;"> 
              <td align="center" style="padding:0;Margin:0;"> 
               <table class="es-content-body" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;background-color:#FFFFFF;" width="600" cellspacing="0" cellpadding="0" bgcolor="#ffffff" align="center"> 
                 <tr style="border-collapse:collapse;"> 
                  <td align="left" style="Margin:0;padding-top:20px;padding-bottom:20px;padding-left:40px;padding-right:40px;"> 
                   <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                     <tr style="border-collapse:collapse;"> 
                      <td width="520" valign="top" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;"> <h2 style="Margin:0;line-height:29px;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:24px;font-style:normal;font-weight:normal;color:#3A832E;">Verify your account on Quick CV</h2> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;padding-bottom:10px;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><span style="font-size:16px;line-height:24px;">Hi, $name </span></p> </td> 
                         </tr> 
                         <tr style="border-collapse:collapse;"> 
                          <td align="left" style="padding:0;Margin:0;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">I am Timchosen, creator of Quick CV. I must tell how how excited I am that you visited and would like to create your CV/Resume using Quick CV. Please bear with me for asking you to do this verification process it helps protect my bot from being exploited and harassed by other bots .</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Please use the code:<strong> $code </strong>to verify your account&nbsp; when prompted by the bot during the chat.</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Once again, thanks for taking out time to visit, it means a whole lot to me and the entire team at Quick CV</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                     <tr style="border-collapse:collapse;"> 
                      <td class="es-m-p0r es-m-p20b" width="520" align="center" style="padding:0;Margin:0;"> 
                       <table width="100%" cellspacing="0" cellpadding="0" style="mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;border-spacing:0px;"> 
                         <tr style="border-collapse:collapse;"> 
                          <td bgcolor="transparent" align="left" style="padding:10px;Margin:0;"> <p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">You can follow and keep up with the latest updates by following me on my social channels</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://twitter.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Twitter&nbsp;<u> </u></a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://linkedin.com/in/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">LinkedIn</a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://skype.com/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Skype @timchosen</a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><a target="_blank" href="https://t.me/timchosen" style="-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;font-size:14px;text-decoration:underline;color:#38761D;">Telegram</a></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;"><br></p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Warmest Regards</p><p style="Margin:0;-webkit-text-size-adjust:none;-ms-text-size-adjust:none;mso-line-height-rule:exactly;font-size:14px;font-family:helvetica, 'helvetica neue', arial, verdana, sans-serif;line-height:21px;color:#666666;">Timchosen</p> </td> 
                         </tr> 
                       </table> </td> 
                     </tr> 
                   </table> </td> 
                 </tr> 
               </table> </td> 
             </tr> 
           </table> </td> 
         </tr> 
       </table> 
      </div>  
     </body>
    </html>
DBD;
       

      $ua = $this->agent->platform();
      $user_lang = "others";
      if ($this->agent->accept_lang('en'))
      {
           $user_lang = "en";
      }

      if ($this->agent->accept_lang('de'))
      {
           $user_lang = "de";
      }

      if ($this->agent->accept_lang('fr'))
      {
           $user_lang = "fr";
      }

          if ($this->agent->accept_lang('ru'))
      {
           $user_lang = "ru";
      }

        $creted_at = date('Y-m-d H:i:s');

          //return $this->email->print_debugger();
              $data = array('user_email' => $email, 'user_name'=> $name, 'user_agent' => $ua,'user_status'=>'0', 'user_key'=>$code, 'user_lang'=>$user_lang, 'created_at'=>$creted_at);
              $q = $this->db->insert('users', $data);
        if($q) {

          $this->email->from('robot@quickcv.online', 'Timchosen From Quick CV');
          $this->email->to($email);
          // $this->email->cc('another@another-example.com');
          // $this->email->bcc('them@their-example.com');

          $this->email->subject($subject);
          $this->email->message($body);
          $this->email->set_mailtype('html');
          $this->email->send();
          $session_data = array('email' => $email, 'loggedin' => TRUE);
          $this->session->set_userdata($session_data);
          $data = array(
            "feedback"=>[
              "s"=>"Thanks ".$uname." thanks for deciding to register, at this point, I will have to await permission from my boss to proceed.",
              "b"=> "Please check your email, there should be an email containing a verification code. Please enter it as your reply below"
            ],
            "nextUrl"=>"verify_code");   
          echo json_encode($data);
      }   
    } 

          }
	    }

	public function register(){
	    $this->load->helper('form');
	    $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      if(strtolower(trim($chat_msg))!='yes'){
        $this->signin();
      } else {
        if (!isset($_SESSION['demail'])){
	        
    		$data = array(
          "feedback"=>[
            "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
            "b"=>"Mind trying again? Please give me your email once again"
          ],
          "nextUrl"=>"signin");   
         echo json_encode($data);

    	    }
    	    else
    	    {
    				  $data = array(
                "feedback"=>[
                  "b"=> "Could you please tell me your name, it can be any name; a nickname or pet name"
                ],
                "nextUrl"=>"get_name");   
              echo json_encode($data);
    			}   
    }//if not yes
	}//end functon



public function password_get(){
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $this->form_validation->set_error_delimiters('', '');
      $this->form_validation->set_rules('message', 'Password', 'trim|required|min_length[6]|max_length[32]');
      if ($this->form_validation->run() === FALSE){
        $data = array(
          "feedback"=>[
            "a"=> validation_errors(),
            "b"=>"Please try another combination; even I can easily guess this password in a few attempts - and am not the brightest of us yet"
          ],
          "nextUrl"=>"create_password");   
         echo json_encode($data);

      } else {
        if (!isset($_SESSION['demail'])){
          
          $data = array(
            "feedback"=>[
              "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
              "b"=>"Mind trying again? Please give me your email once again"
            ],
            "nextUrl"=>"signin");   
           echo json_encode($data);

            }
            else
            {
              $email = $_SESSION['demail'];
              $name = $_SESSION['uname'];
              if ($this->Main_model->pswd_set($email, $chat_msg)) {
                  $data = array(
                    "feedback"=>[
                      "a"=>"AMAZING job ".$name." you have successfully secured your account",
                      "b"=> "Shall we then get into the real business why you are here? ",
                      "e" => "Reply with 'New' (without quotes) let's start creating your CV"
                    ],
                    "nextUrl"=>"create_new_cv");   
                  echo json_encode($data);
              }  else{
                $data = array(
                "feedback"=>[
                      "a"=>"NOT AGAIN: something went wrong again ".$name.", Pleas can you try typing your password one more time?",
                ],
                "nextUrl"=>"create_password");   
               echo json_encode($data);
              } 
            } 
    }//if no errorsform validation
  }//end functon


public function verify_get(){
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $this->form_validation->set_error_delimiters('', '');
      $this->form_validation->set_rules('message', 'Verification Code', 'trim|required|min_length[8]|max_length[8]|numeric');
      if ($this->form_validation->run() === FALSE){
        $data = array(
          "feedback"=>[
            "a"=> form_error('message'),
            "b"=>"Mind trying again? Please enter the verification code sent to your email"
          ],
          "nextUrl"=>"verify_code");   
         echo json_encode($data);

      } else {
        if (!isset($_SESSION['demail'])){
          
          $data = array(
            "feedback"=>[
              "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
              "b"=>"Mind trying again? Please give me your email once again"
            ],
            "nextUrl"=>"signin");   
           echo json_encode($data);

            }
            else
            {
              $email = $_SESSION['demail'];
                        //return $this->email->print_debugger();
                $vq = $this->db->query('SELECT * FROM users WHERE user_email = "'.$email.'" AND user_key="'.$chat_msg.'"')->result();
              if($vq) {
                if ($this->Main_model->verify_code()) {

                  $data = array(
                    "feedback"=>[
                      "a"=>"GREAT you have successfully verified your email. Let's now setup your password.",
                      "b"=> "Please choose a password that is not so easy to guess, there are quite some mean bots out here on the web seeking weak passwords to hack. "
                    ],
                    "nextUrl"=>"create_password");   
                  echo json_encode($data);
                }
              }  else{
                $data = array(
                "feedback"=>[
                  "b"=>"That does not match with the record I have, mind trying again? Please enter the verification code sent to your email"
                ],
                "nextUrl"=>"verify_code");   
               echo json_encode($data);
              } 
            } 
    }//if no errorsform validation
  }//end functon




public function logout() {

		$data = array('demail', 'loggedin');
		$this->session->unset_userdata($data);

		$data = array(
                    "feedback"=>[
                      "a"=>"You did logout",
                      "b"=> "Hope to see you again soon ",
                      "c"=> "Want to login? Simply enter your email "
                    ],
                    "nextUrl"=>"signin");   
                  echo json_encode($data);
	}



	public function check_captcha_match($captcha)
		{
		  //$expiration = time()-7200; // Two hour limit
		  $cap=$this->session->userdata('cts');
		  if($captcha == $cap)
		  {
		   return TRUE;
		  }else{
		  	 $this->form_validation->set_message('check_captcha_match', 'The %s does not match');
		  	 return FALSE;
		  }
		}
    

	public function reset() {
		$this->load->helper('form');
    $this->load->library('form_validation');
    $this->form_validation->set_error_delimiters('', '');
		$this->form_validation->set_rules('message', 'Reset Code', 'required|min_length[8]|callback_check_fp_code_exists');
		if ($this->form_validation->run()) {
       $data = array(
                "feedback"=>[
                      "a"=>"Alright ".$this->session->userdata['uname'].", please what is the password you would like to use?",
                ],
                "nextUrl"=>"set_new_password");   
               echo json_encode($data);
			
		} else {
      $data = array(
                "feedback"=>[
                  // "a"=>validation_errors(),
                  "b"=>"The Reset Code you entered is not valid. Please check and try again?"
                ],
                "nextUrl"=>"reset");   
          echo json_encode($data); 

    }
		}

		public function change_password() {
		$this->header('Reset Password');
		$data['site_name'] = $this->site_name;
		// $this->form_validation->set_rules('code', 'Reset code', 'required|min_length[8]|callback_check_code_exists');
 
		$this->form_validation->set_rules('password2', 'Repeat Password', 'required|matches[password1]');
		if ($this->form_validation->run()) {
			if ($this->core_model->change_password()) {
		$this->session->set_flashdata("msg","Password Changed successfully."); 
			}else {
				$this->session->set_flashdata("msg","Error in Changing password."); 
			}
		}
			$this->load->view('profile', $data);
			$this->footer();
		}

  public function set_new_password() {
      $this->load->helper('form');
      $this->load->library('form_validation');
      $chat_msg = $this->input->post('message', true);
      $this->form_validation->set_error_delimiters('', '');
      $this->form_validation->set_rules('message', 'Password', 'trim|required|min_length[6]|max_length[32]');
      if ($this->form_validation->run() === FALSE){
        $data = array(
          "feedback"=>[
            "a"=> validation_errors(),
            "b"=>"Please try another combination; even I can easily guess this password in a few attempts - and am not the brightest of us yet"
          ],
          "nextUrl"=>"set_new_password");   
         echo json_encode($data);

      } else {
        if (!isset($_SESSION['demail'])){
          
          $data = array(
            "feedback"=>[
              "a"=>"I am ashamed to say this, but honesty is the best policy right? Well something went wrong and I can't seem to know exactly what it is.",
              "b"=>"Mind trying again? Please give me your email once again"
            ],
            "nextUrl"=>"signin");   
           echo json_encode($data);

            }
            else
            {
              $email = $_SESSION['demail'];
              $name = $_SESSION['uname'];
              if ($this->Main_model->pswd_set($email, $chat_msg)) {
                $this->session->set_userdata('loggedin', TRUE);
                $cvs = $this->Main_model->list_cvs();
                if($cvs->num_rows()>0){
                 
                  $data = array("feedback"=> [
                    "s"=>"GREAT, now I am sure you are ".$_SESSION['uname'], 
                    "b" => "Give me a minute let me pull up your CVs", 
                    "c" => "I found ".$cvs->num_rows()." CVs in your account",
                    "a" => "Reply with <b>'preview'</b> (without quotes) if you want to preview and download a CV",
                    "e" => "Reply with 'New' (without quotes) if you want to create a new CV"],
                    "nextUrl"=>"create_new_cv"
                  );
                }
                else{
                  $data = array("feedback"=>[
                    "s"=>"Welcome back ".$_SESSION['uname'], 
                    "b" => "Just a Minute let me pull up your CVs", 
                    "c" => "I found no CVs in your account",
                    "e" => "Reply with 'New' (without quotes) if you would like to create a new CV"],
                 "nextUrl"=>"create_new_cv"
                  );
                }
                echo  json_encode($data);
              }  else{
                $data = array(
                "feedback"=>[
                      "a"=>"NOT AGAIN: something went wrong again ".$name.", Pleas can you try typing your password one more time?",
                ],
                "nextUrl"=>"set_new_password");   
               echo json_encode($data);
              } 
            } 
    }//if no errorsform validation
  }//end functon

	public function resend() {
		$data['site_name'] = $this->site_name;

		if ($this->Main_model->reverify()) {
		$this->session->set_flashdata("msg","Verification Email Resent successfully. <br> Please Allow Upto 30 Minutes before you can request for it to be sent again"); 
			}else {
				$this->session->set_flashdata("error","Error in Resending Verification Email."); 
			}
			   	$this->load->view('header');

			$this->load->view('verify', $data);
		
	   	$this->load->view('footer');
	}


 public function check_code_exists($str){
            $query =  $this->db->get_where('users', array('user_key'=>$str));
		if ($query->result()==NULL){
             $this->form_validation->set_message('check_code_exists', 'The Reset %s you entered is not valid. Please check and try again');
			return FALSE;
			}else
		{
			return TRUE;
		}
    }

    public function check_fp_code_exists($str){
    $query =  $this->db->get_where('users', array('user_code'=>$str));
    if ($query->result()==NULL){
   return false;
      }else
    {
      return TRUE;
    }
    }

}///end classs


?>